# WAIMS 2.0 — Hocuspocus (Yjs) Collaboration Server (`apps/collab`)

Real-time collaborative editing server powering the WAIMS book editor (`P2-T04`), built on `@hocuspocus/server` and `yjs`.

## Architecture & Security
1. **Deny-by-default Authentication (`SocketAuthGuard`):**
   - Every WebSocket connection authenticates via Hocuspocus `token` or `Cookie: waims_session=...`.
   - Validates active session through `@waims/db`, enforces document identifier allowlist (`/^[a-zA-Z0-9:_-]{2,128}$/`), rejects `reader` accounts, and rejects cross-author connections when a document already belongs to another author (`OWASP A01`).
2. **Yjs CRDT Persistence (`DocumentHistoryStore` / Postgres):**
   - `onLoadDocument` restores persisted base64 Yjs state (`Y.applyUpdate`) into the active `Y.Doc`.
   - `onStoreDocument` debounces (2 s default, 10 s max) and persists `Y.encodeStateAsUpdate(doc)` plus extracted ProseMirror JSON / plain text into `DocumentHistoryStore` (and Postgres `document_states` once `ticket-persistence-history` is merged).

## Running Locally
```bash
pnpm --filter @waims/collab dev
```
Default bind: `ws://127.0.0.1:1234` (configure via `COLLAB_HOST`, `COLLAB_PORT`, and `NEXT_PUBLIC_COLLAB_URL` in `.env`).
