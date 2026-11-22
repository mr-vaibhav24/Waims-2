"""
Script wrapper forwarding to benchmark/dictation_bakeoff.py (P2-T30).
"""

from __future__ import annotations

import sys
from pathlib import Path

# Ensure worker root is in path
WORKER_ROOT = Path(__file__).resolve().parents[1]
if str(WORKER_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKER_ROOT))

from benchmark.dictation_bakeoff import (
    AVAILABLE_ENGINES,
    DEFAULT_CORPUS,
    DEFAULT_MANIFEST,
    EngineSpec,
    BakeoffUtterance,
    compute_wer_cer,
    levenshtein_distance,
    load_corpus,
    load_manifest,
    normalize_text,
    parse_voice_commands,
    run_benchmark,
    main,
)

if __name__ == "__main__":
    main()
