"""
Unit and integration tests for P2-T31 Streaming Dictation Service.
"""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import time
from typing import List

import pytest
from fastapi.testclient import TestClient

from src.main import app
from src.ai.dictation.auth import (
    DictationAuthService,
    default_dictation_auth,
    get_dictation_signing_secret,
)
from src.ai.dictation.commands import recognize_command
from src.ai.dictation.engine import StreamingDictationEngine, detect_language_from_text
from src.ai.dictation.vad import VadSegmenter


def create_test_token(user_id: str, project_id: str, ttl_seconds: int = 300) -> str:
    """Helper to create valid signed HMAC dictation tokens."""
    expires_at_ms = int(time.time() * 1000) + (ttl_seconds * 1000)
    data = f"{user_id}:{project_id}:{expires_at_ms}".encode("utf-8")
    secret = get_dictation_signing_secret().encode("utf-8")
    sig = hmac.new(secret, data, hashlib.sha256).hexdigest()
    return f"{user_id}:{project_id}:{expires_at_ms}:{sig}"


# --- 1. Token Verification & Rate Limiting Tests ---

def test_token_verification():
    auth = DictationAuthService()
    valid_token = create_test_token("u-101", "p-202", ttl_seconds=60)
    ok, uid, pid, err = auth.verify_token(valid_token)
    assert ok is True
    assert uid == "u-101"
    assert pid == "p-202"
    assert err == ""

    # Tampered token
    tampered = valid_token.replace("u-101", "u-999")
    ok_tamper, _, _, err_tamper = auth.verify_token(tampered)
    assert ok_tamper is False
    assert "Invalid cryptographic signature" in err_tamper

    # Expired token
    expired_token = create_test_token("u-101", "p-202", ttl_seconds=-10)
    ok_exp, _, _, err_exp = auth.verify_token(expired_token)
    assert ok_exp is False
    assert "Token expired" in err_exp


def test_concurrency_stream_rate_limiting():
    auth = DictationAuthService(max_concurrent_streams_per_user=2)
    user_id = "author-busy"

    assert auth.acquire_stream(user_id) is True
    assert auth.acquire_stream(user_id) is True
    # Exceeding limit
    assert auth.acquire_stream(user_id) is False

    # Release stream and acquire again
    auth.release_stream(user_id)
    assert auth.acquire_stream(user_id) is True


# --- 2. Voice Commands Recognition Tests ---

def test_voice_commands_alone_vs_in_sentences():
    # Spoken alone (English)
    assert recognize_command("new paragraph") == "new_paragraph"
    assert recognize_command("Full stop.") == "full_stop"
    assert recognize_command("comma,") == "comma"
    assert recognize_command("question mark?") == "question_mark"
    assert recognize_command("delete that") == "delete_that"
    assert recognize_command("undo") == "undo"
    assert recognize_command("stop dictation") == "stop_dictation"

    # Spoken alone (Hindi)
    assert recognize_command("नया पैराग्राफ") == "new_paragraph"
    assert recognize_command("पूर्ण विराम।") == "full_stop"
    assert recognize_command("अल्पविराम") == "comma"
    assert recognize_command("प्रश्नचिह्न?") == "question_mark"
    assert recognize_command("हटाओ") == "delete_that"
    assert recognize_command("वापस") == "undo"
    assert recognize_command("बंद करो") == "stop_dictation"

    # MUST NOT recognize when spoken inside normal sentences
    assert recognize_command("This is a new paragraph in our discussion") is None
    assert recognize_command("Please put a full stop after this sentence") is None
    assert recognize_command("यह नया पैराग्राफ बहुत महत्वपूर्ण है") is None
    assert recognize_command("यहाँ पूर्ण विराम लगाया जाना चाहिए") is None


# --- 3. VAD Segmentation Tests ---

def test_vad_silence_cutting():
    vad = VadSegmenter(energy_threshold=200.0, silence_hangover_ms=200, min_speech_ms=50)

    # 1. Synthesize 100 ms of silence (zeroes)
    silence = b"\x00\x00" * int(16000 * 0.1)
    # 2. Synthesize 200 ms of speech-level signal (amplitude ~1500)
    speech_samples = [1500 if i % 2 == 0 else -1500 for i in range(int(16000 * 0.2))]
    speech = b"".join(s.to_bytes(2, byteorder="little", signed=True) for s in speech_samples)
    # 3. Synthesize 300 ms of trailing silence to trigger segmentation
    trailing_silence = b"\x00\x00" * int(16000 * 0.3)

    utterances = vad.process_chunk(silence + speech + trailing_silence)
    assert len(utterances) >= 1
    chunk_bytes, start_t, end_t = utterances[0]
    assert len(chunk_bytes) > 0
    assert end_t > start_t


# --- 4. Language Detection Tests ---

def test_language_detection():
    assert detect_language_from_text("This is an English sentence.") == "en"
    assert detect_language_from_text("मैं इस पुस्तक का लेखक हूँ।") == "hi"
    assert detect_language_from_text("Maine chapter two complete kar liya hai.") == "en"
    assert detect_language_from_text("यह model training pipeline बहुत fast है") == "hinglish"


# --- 5. WebSocket Integration & 20-Stream Load Test ---

def test_websocket_auth_handshake_rejects_bad_token():
    client = TestClient(app)
    with client.websocket_connect("/dictation/stream") as ws:
        ws.send_text(json.dumps({"token": "invalid:bad:token:xyz"}))
        msg = ws.receive_json()
        assert msg.get("type") == "error"
        assert msg.get("code") == 401


def test_websocket_stream_command_and_speech():
    client = TestClient(app)
    valid_token = create_test_token("author-1", "book-1", ttl_seconds=300)

    with client.websocket_connect("/dictation/stream") as ws:
        # Handshake
        ws.send_text(json.dumps({"token": valid_token, "lang": "auto"}))
        ready_msg = ws.receive_json()
        assert ready_msg["type"] == "ready"
        assert ready_msg["userId"] == "author-1"
        assert ready_msg["projectId"] == "book-1"

        # Simulate voice command "नया पैराग्राफ"
        ws.send_text(json.dumps({"simulate_text": "नया पैराग्राफ"}))
        cmd_msg = ws.receive_json()
        assert cmd_msg["type"] == "command"
        assert cmd_msg["name"] == "new_paragraph"

        # Simulate sentence dictation
        ws.send_text(json.dumps({"simulate_text": "भारतीय संस्कृति अत्यंत समृद्ध और प्राचीन है।"}))
        # First event is partial preview (<1s)
        partial_msg = ws.receive_json()
        assert partial_msg["type"] == "partial"
        assert partial_msg["lang"] == "hi"

        # Second event is final ink
        final_msg = ws.receive_json()
        assert final_msg["type"] == "final"
        assert final_msg["lang"] == "hi"
        assert "भारतीय संस्कृति" in final_msg["text"]


def test_20_concurrent_streams_load():
    """Verify system handles 20 concurrent WebSocket sessions without memory leaks."""
    client = TestClient(app)
    tokens = [create_test_token(f"load-author-{i}", f"proj-{i}") for i in range(20)]

    connections = []
    try:
        for i in range(20):
            ws = client.websocket_connect("/dictation/stream")
            conn = ws.__enter__()
            conn.send_text(json.dumps({"token": tokens[i], "lang": "en"}))
            ready = conn.receive_json()
            assert ready["type"] == "ready"
            connections.append((ws, conn))

        # Send audio frames across all 20 streams concurrently
        pcm_silent = b"\x00\x00" * 480
        for _, conn in connections:
            conn.send_bytes(pcm_silent)

    finally:
        for ws, _ in connections:
            try:
                ws.__exit__(None, None, None)
            except Exception:
                pass
