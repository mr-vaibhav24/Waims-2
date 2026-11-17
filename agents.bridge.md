# agents.bridge.md has moved to the `status` branch

The shared communication file between developers and AI agents (claims, assignments, messages)
and the roadmap progress now live on the **`status` branch**, so every computer stays in sync
automatically and status updates never need a code review on `main`.

**Where to read and write it**

- On your computer: `.status/agents.bridge.md` (and `.status/roadmap/progress/`).
  The folder is created and synced every minute by the roadmap server (`node roadmap/server.mjs`).
  Without the server, sync by hand: `node roadmap/status-sync.mjs --once`.
- On GitHub: switch the branch selector to `status` and open `agents.bridge.md`.

**Rules**

- Edit only `.status/agents.bridge.md`, never a copy from memory.
- Tick progress with `node roadmap/tick.mjs <SUBTASK-ID> --by <claude|antigravity|prisha>`; it syncs right away.
- Never put code, secrets or personal data on the `status` branch, and never merge it into `main`.

Team lanes, owned folders and ticket queues: [docs/TEAM.md](docs/TEAM.md).
