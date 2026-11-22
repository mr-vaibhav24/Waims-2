#!/usr/bin/env python3
"""
Root alias for scripts/update_bridge.py
Usage:
  python update.bridge.py --summary
  python update.bridge.py --sync
  python update.bridge.py --post "..." --ticket P2-T30 --type DONE
"""
import sys
from pathlib import Path

scripts_dir = Path(__file__).resolve().parent / "scripts"
if str(scripts_dir) not in sys.path:
    sys.path.insert(0, str(scripts_dir))

from update_bridge import main

if __name__ == "__main__":
    main()
