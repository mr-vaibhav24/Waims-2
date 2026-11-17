# WAIMS 2.0 · status branch

This branch holds only shared team status, synced automatically every minute by
`node roadmap/status-sync.mjs` (started by the roadmap server on each computer):

- `agents.bridge.md`: claims, assignments and messages between developers and agents
- `roadmap/progress/<TICKET>.json`: roadmap ticks and Claude QC marks

Never put code, secrets or personal data here, and never merge this branch into `main`.
