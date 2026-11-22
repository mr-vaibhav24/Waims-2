#!/usr/bin/env python3
"""
WAIMS 2.0 Agent Bridge Management & Sync Tool (Python).

Provides CLI and programmatic utilities to:
  1. Inspect the live bridge status, claims board, and assignments.
  2. Post structured messages (START, PROGRESS, DONE, HANDOFF, DECISION).
  3. Keep root agents.bridge.md, agent_bridge.md, and .status/agents.bridge.md in sync.
  4. Trigger status branch sync (via git worktree or roadmap/status-sync.mjs).
"""

from __future__ import annotations

import argparse
import datetime
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parent.parent if (Path(__file__).resolve().parent.name == "scripts") else Path(__file__).resolve().parent
ROOT_BRIDGE = REPO_ROOT / "agents.bridge.md"
ROOT_AGENT_BRIDGE = REPO_ROOT / "agent_bridge.md"
STATUS_BRIDGE = REPO_ROOT / ".status" / "agents.bridge.md"


def get_current_ist_timestamp() -> str:
    """Format current time in IST (UTC+5:30) as required by bridge protocol."""
    utc_now = datetime.datetime.now(datetime.timezone.utc)
    ist_tz = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    ist_now = utc_now.astimezone(ist_tz)
    return ist_now.strftime("%Y-%m-%d %H:%M IST")


def read_bridge_content(path: Path) -> str:
    if not path.exists():
        return ""
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        return f.read()


def write_bridge_content(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def post_bridge_message(
    agent: str,
    msg_type: str,
    content: str,
    ticket: Optional[str] = None,
    sync_status: bool = True,
) -> None:
    """
    Append a standardized message entry to all bridge files.
    """
    ts = get_current_ist_timestamp()
    ticket_hdr = f" Â· {ticket}" if ticket else ""
    header_line = f"[{ts}] {agent.upper()} Â· {msg_type.upper()}{ticket_hdr}\n"
    entry = f"\n{header_line}{content.strip()}\n"

    for bridge_file in (STATUS_BRIDGE, ROOT_BRIDGE, ROOT_AGENT_BRIDGE):
        if bridge_file.exists():
            text = read_bridge_content(bridge_file)
            write_bridge_content(bridge_file, text + entry)
            print(f"Updated {bridge_file.name}")

    if sync_status:
        sync_bridge()


def sync_bridge() -> bool:
    """Trigger the status sync script to commit and push changes on the status branch."""
    status_script = REPO_ROOT / "roadmap" / "status-sync.mjs"
    if not status_script.exists():
        print("roadmap/status-sync.mjs not found, skipping auto-sync")
        return False

    try:
        res = subprocess.run(
            ["node", str(status_script), "--once"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        print(f"Status sync output: {res.stdout.strip()}")
        if res.returncode != 0 and res.stderr:
            print(f"Status sync warning: {res.stderr.strip()}")
        return res.returncode == 0
    except Exception as e:
        print(f"Error executing status sync: {e}")
        return False


def print_bridge_summary() -> None:
    """Print high-level analysis of current bridge status and recent activity."""
    target_file = STATUS_BRIDGE if STATUS_BRIDGE.exists() else ROOT_BRIDGE
    if not target_file.exists():
        print("No agents.bridge.md file found.")
        return

    content = read_bridge_content(target_file)
    lines = content.splitlines()

    print("=" * 70)
    print(f"WAIMS 2.0 BRIDGE ANALYSIS ({target_file.name})")
    print("=" * 70)

    # 1. Active Task Extraction
    prisha_task = None
    vaibhav_task = None
    for i, line in enumerate(lines):
        if "PRISHA'S CURRENT ACTIVE TASK" in line or "PRISHA'S CURRENT TASK" in line:
            prisha_task = lines[i : min(i + 8, len(lines))]
        elif "VAIBHAV'S CURRENT ACTIVE TASK" in line or "VAIBHAV'S CURRENT TASK" in line:
            vaibhav_task = lines[i : min(i + 8, len(lines))]

    if prisha_task:
        print("\n[Prisha Active Task - Lane A]")
        for l in prisha_task:
            if l.strip() and not l.startswith("## ") and not l.startswith("---"):
                print("  " + l.strip())

    if vaibhav_task:
        print("\n[Vaibhav Active Task - Lane B]")
        for l in vaibhav_task:
            if l.strip() and not l.startswith("## ") and not l.startswith("---"):
                print("  " + l.strip())

    # 2. Extract Claims if present
    in_claims = False
    claims: List[str] = []
    for line in lines:
        if "## 3. Claims board" in line:
            in_claims = True
            continue
        if in_claims:
            if line.startswith("## "):
                in_claims = False
                continue
            if line.startswith("|") and not line.startswith("| ---") and not line.startswith("| Ticket"):
                claims.append(line)

    if claims:
        print(f"\n[Claims Board Summary] Total Tracked Claims: {len(claims)}")
        for c in claims[-6:]:
            parts = [p.strip() for p in c.split("|")[1:-1]]
            if len(parts) >= 6:
                ticket, agent, branch, start, status, note = parts[:6]
                print(f"  * {ticket} ({agent}) -> [{status}] on {branch}")

    # 3. Project Health & Stats
    for idx, line in enumerate(lines):
        if "OVERALL PROJECT HEALTH" in line or "Total Completed Items" in line:
            print("\n[Project Health & Completion Status]")
            for hl in lines[idx : min(idx + 7, len(lines))]:
                if hl.strip() and not hl.startswith("## ") and not hl.startswith("---"):
                    print("  " + hl.strip())
            break

    # 4. Recent Bridge Activity
    msg_headers: List[int] = []
    for idx, line in enumerate(lines):
        if re.match(r"^\[2026-\d{2}-\d{2}\s+\d{2}:\d{2}\s+[A-Z]+\]", line):
            msg_headers.append(idx)

    if msg_headers:
        print(f"\n[Recent Logged Activity (Last {min(5, len(msg_headers))} Entries)]")
        for h_idx in msg_headers[-5:]:
            entry_lines = lines[h_idx : min(h_idx + 6, len(lines))]
            print("  " + entry_lines[0])
            for el in entry_lines[1:]:
                if el.strip() and not re.match(r"^\[2026-\d{2}-\d{2}", el):
                    print("    " + el.strip())
            print()


def main() -> None:
    parser = argparse.ArgumentParser(description="WAIMS 2.0 Bridge Management Utility")
    parser.add_argument("--summary", action="store_true", help="Print summary of bridge status")
    parser.add_argument("--sync", action="store_true", help="Sync status branch with remote")
    parser.add_argument("--post", type=str, help="Message text to append to bridge")
    parser.add_argument("--agent", type=str, default="prisha", help="Agent identifier (default: prisha)")
    parser.add_argument("--type", type=str, default="PROGRESS", help="Message type (START, PROGRESS, DONE, etc.)")
    parser.add_argument("--ticket", type=str, default=None, help="Associated ticket ID (e.g. P2-T30)")

    args = parser.parse_args()

    if args.post:
        post_bridge_message(
            agent=args.agent,
            msg_type=args.type,
            content=args.post,
            ticket=args.ticket,
            sync_status=True,
        )
    elif args.sync:
        sync_bridge()
    else:
        print_bridge_summary()


if __name__ == "__main__":
    main()
