#!/usr/bin/env python3
"""
P2-T27b Reproducible 50-Line Mixed Hindi + English Handwriting Benchmark.

Measures REAL word accuracy, character accuracy, and p50/p95 latency across:
  - 20 Hindi (Devanagari) lines
  - 15 English (Latin) lines
  - 15 Mixed Hindi + English lines (including "मैं यहाँ जाना चाहता हूँ in Jaipur")

Directory layout expected under --images-dir:
  <images-dir>/<line_id>/w01.png, w02.png, ... (one PNG crop per word in the manifest)

Refuses to fabricate or estimate numbers if model weights or PNG crops are missing.

Usage:
  cd apps/worker
  python scripts/benchmark_handwriting_50.py --images-dir /path/to/handwritten_crops
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import statistics
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Tuple

WORKER_ROOT = Path(__file__).resolve().parents[1]
if str(WORKER_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKER_ROOT))

from src.ai.handwriting.mixed_engine import (  # noqa: E402
    HandwritingBackendUnavailableError,
    MixedHandwritingEngine,
)

DEFAULT_MANIFEST = WORKER_ROOT / "data" / "handwriting_benchmark_50.json"


def levenshtein_distance(seq_a: List[str] | str, seq_b: List[str] | str) -> int:
    if len(seq_a) < len(seq_b):
        return levenshtein_distance(seq_b, seq_a)
    if len(seq_b) == 0:
        return len(seq_a)
    prev = list(range(len(seq_b) + 1))
    for i, a in enumerate(seq_a):
        curr = [i + 1]
        for j, b in enumerate(seq_b):
            curr.append(min(prev[j + 1] + 1, curr[j] + 1, prev[j] + (0 if a == b else 1)))
        prev = curr
    return prev[-1]


def compute_line_metrics(reference: str, hypothesis: str) -> Tuple[float, float]:
    ref_words = reference.strip().split()
    hyp_words = hypothesis.strip().split()
    wer = levenshtein_distance(ref_words, hyp_words) / max(1, len(ref_words))
    cer = levenshtein_distance(reference.strip(), hypothesis.strip()) / max(1, len(reference.strip()))
    word_acc = max(0.0, 1.0 - wer)
    char_acc = max(0.0, 1.0 - cer)
    return word_acc, char_acc


def percentile(values: List[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return round(ordered[idx], 1)


def load_word_pngs(images_dir: Path, line_id: str, expected_words: int) -> List[Tuple[str, str]]:
    line_dir = images_dir / line_id
    if not line_dir.is_dir():
        raise FileNotFoundError(f"Missing word PNG directory for {line_id}: {line_dir}")
    pngs = sorted(line_dir.glob("*.png"))
    if len(pngs) != expected_words:
        raise ValueError(
            f"Line {line_id} expects {expected_words} word PNGs, found {len(pngs)} in {line_dir}"
        )
    loaded: List[Tuple[str, str]] = []
    for idx, p in enumerate(pngs, start=1):
        b64 = base64.b64encode(p.read_bytes()).decode("ascii")
        loaded.append((f"w{idx:02d}", b64))
    return loaded


def run_benchmark(manifest_path: Path, images_dir: Path) -> Dict[str, Any]:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    lines = manifest["lines"]
    engine = MixedHandwritingEngine()

    per_split: Dict[str, Dict[str, List[float]]] = {
        "hi": {"word_acc": [], "char_acc": [], "latency_ms": []},
        "en": {"word_acc": [], "char_acc": [], "latency_ms": []},
        "mixed": {"word_acc": [], "char_acc": [], "latency_ms": []},
    }
    detailed: List[Dict[str, Any]] = []

    for item in lines:
        word_inputs = load_word_pngs(images_dir, item["id"], len(item["words"]))
        started = time.perf_counter()
        result = engine.recognize_words(word_inputs, lang_hint="auto")
        elapsed_ms = (time.perf_counter() - started) * 1000.0

        w_acc, c_acc = compute_line_metrics(item["groundTruth"], result.lineText)
        bucket = per_split[item["split"]]
        bucket["word_acc"].append(w_acc)
        bucket["char_acc"].append(c_acc)
        bucket["latency_ms"].append(elapsed_ms)

        detailed.append(
            {
                "id": item["id"],
                "split": item["split"],
                "groundTruth": item["groundTruth"],
                "predicted": result.lineText,
                "wordAccuracy": round(w_acc, 4),
                "charAccuracy": round(c_acc, 4),
                "latencyMs": round(elapsed_ms, 1),
                "engine": result.engine,
            }
        )

    summary: Dict[str, Any] = {}
    all_w: List[float] = []
    all_c: List[float] = []
    all_lat: List[float] = []
    for split, vals in per_split.items():
        all_w.extend(vals["word_acc"])
        all_c.extend(vals["char_acc"])
        all_lat.extend(vals["latency_ms"])
        summary[split] = {
            "count": len(vals["word_acc"]),
            "wordAccuracyPct": round(statistics.mean(vals["word_acc"]) * 100.0, 2),
            "charAccuracyPct": round(statistics.mean(vals["char_acc"]) * 100.0, 2),
            "p50LatencyMs": percentile(vals["latency_ms"], 50),
            "p95LatencyMs": percentile(vals["latency_ms"], 95),
        }

    summary["overall"] = {
        "count": len(all_w),
        "wordAccuracyPct": round(statistics.mean(all_w) * 100.0, 2),
        "charAccuracyPct": round(statistics.mean(all_c) * 100.0, 2),
        "p50LatencyMs": percentile(all_lat, 50),
        "p95LatencyMs": percentile(all_lat, 95),
    }

    return {"manifestVersion": manifest["version"], "summary": summary, "lines": detailed}


def main() -> int:
    parser = argparse.ArgumentParser(description="Run 50-line Hindi/English handwriting benchmark")
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument("--images-dir", type=Path, required=True, help="Directory with <line_id>/*.png crops")
    parser.add_argument("--out", type=Path, default=None, help="Optional JSON report output path")
    args = parser.parse_args()

    try:
        report = run_benchmark(args.manifest, args.images_dir)
    except (FileNotFoundError, ValueError, HandwritingBackendUnavailableError) as exc:
        print(f"BENCHMARK BLOCKED (real measurements required, never estimated): {exc}", file=sys.stderr)
        return 2

    payload = json.dumps(report, ensure_ascii=False, indent=2)
    if args.out:
        args.out.write_text(payload, encoding="utf-8")
    print(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
