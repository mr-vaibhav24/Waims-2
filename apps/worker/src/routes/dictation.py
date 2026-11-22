"""
WebSocket streaming dictation route (P2-T31).

Endpoint: /dictation/stream
Protocol:
  1. Handshake JSON: { "token": "<signed_token>", "lang": "auto"|"hi"|"en" }
  2. Binary frames: 16 kHz mono signed 16-bit PCM
  3. JSON events:
     - { "type": "ready", "userId": "...", "projectId": "...", "lang": "..." }
     - { "type": "partial", "text": "...", "lang": "..." }
     - { "type": "final", "text": "...", "lang": "...", "start": 1.2, "end": 3.4 }
     - { "type": "command", "name": "new_paragraph" }
     - { "type": "error", "code": 503, "message": "..." }
"""

from __future__ import annotations

import json
from typing import Optional
from dataclasses import asdict
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from src.ai.dictation.auth import default_dictation_auth
from src.ai.dictation.beautify import default_beautify_service
from src.ai.dictation.engine import default_streaming_engine
from src.ai.dictation.vad import VadSegmenter

router = APIRouter(tags=["dictation"])


class HandshakePayload(BaseModel):
    token: str
    lang: str = Field(default="auto")


@router.websocket("/dictation/stream")
async def websocket_dictation_stream(websocket: WebSocket) -> None:
    """Live microphone audio streaming endpoint for editor dictation."""
    await websocket.accept()

    user_id: str | None = None
    project_id: str | None = None
    lang_pref: str = "auto"

    try:
        # Step 1: Wait for handshake message
        init_message = await websocket.receive_text()
        try:
            data = json.loads(init_message)
            token = str(data.get("token", "")).strip()
            lang_pref = str(data.get("lang", "auto")).lower()
            if lang_pref not in ("auto", "hi", "en"):
                lang_pref = "auto"
        except Exception:
            await websocket.send_json(
                {"type": "error", "code": 400, "message": "Invalid initial handshake JSON"}
            )
            await websocket.close(code=4000)
            return

        # Step 2: Cryptographic token authentication
        is_valid, uid, pid, err_reason = default_dictation_auth.verify_token(token)
        if not is_valid or not uid:
            await websocket.send_json(
                {"type": "error", "code": 401, "message": f"Authentication failed: {err_reason}"}
            )
            await websocket.close(code=4003)
            return

        user_id = uid
        project_id = pid

        # Step 3: Rate limiting / concurrency check
        if not default_dictation_auth.acquire_stream(user_id):
            await websocket.send_json(
                {
                    "type": "error",
                    "code": 429,
                    "message": "Too many active concurrent dictation streams",
                }
            )
            await websocket.close(code=4029)
            return

        # Step 4: Engine availability check (fail-closed)
        if not default_streaming_engine.is_available():
            await websocket.send_json(
                {
                    "type": "error",
                    "code": 503,
                    "message": "Voice dictation engine offline or unavailable",
                }
            )
            await websocket.close(code=4503)
            return

        # Send ready confirmation
        await websocket.send_json(
            {
                "type": "ready",
                "userId": user_id,
                "projectId": project_id,
                "lang": lang_pref,
            }
        )

        # Step 5: Streaming loop with RAM-only VAD and inference
        vad = VadSegmenter()

        while True:
            message = await websocket.receive()
            if "bytes" in message and message["bytes"]:
                pcm_chunk = message["bytes"]
                utterances = vad.process_chunk(pcm_chunk)
                for speech_bytes, start_t, end_t in utterances:
                    events = await default_streaming_engine.transcribe_utterance(
                        pcm_bytes=speech_bytes,
                        lang_preference=lang_pref,
                        start_sec=start_t,
                        end_sec=end_t,
                    )
                    for ev in events:
                        await websocket.send_json(asdict(ev))

            elif "text" in message and message["text"]:
                # Support text command simulation in test mode
                text_payload = message["text"]
                try:
                    payload_json = json.loads(text_payload)
                    sim_text = payload_json.get("simulate_text")
                    if sim_text:
                        events = await default_streaming_engine.transcribe_utterance(
                            pcm_bytes=b"",
                            lang_preference=lang_pref,
                            start_sec=0.0,
                            end_sec=1.5,
                            mock_text=sim_text,
                        )
                        for ev in events:
                            await websocket.send_json(asdict(ev))
                except Exception:
                    pass

    except WebSocketDisconnect:
        pass
    except Exception as exc:
        try:
            # Generic error message to prevent leaking internal error details (Hard Rule 3)
            await websocket.send_json(
                {"type": "error", "code": 500, "message": "Streaming dictation error occurred"}
            )
        except Exception:
            pass
    finally:
        if user_id:
            default_dictation_auth.release_stream(user_id)


class BeautifyRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    lang: str = Field(default="auto")
    user_id: str = Field(default="system")
    force_rule_based: bool = Field(default=False)
    provider: Optional[str] = Field(default=None)


@router.post("/dictation/beautify")
async def beautify_dictation_endpoint(payload: BeautifyRequest) -> dict:
    """
    P2-T32 Beautify API: Cleans spoken fillers and repetitions, formats grammar,
    preserves original script and language, guarantees zero new facts, and returns
    edit-log suggestions.
    """
    result = await default_beautify_service.beautify(
        raw_text=payload.text,
        language=payload.lang,
        user_id=payload.user_id,
        force_rule_based=payload.force_rule_based,
        preferred_provider=payload.provider,
    )
    return asdict(result)
