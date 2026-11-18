# WAIMS Official Public MCP Server (P7-T06)

The WAIMS Model Context Protocol (MCP) server allows AI assistants (Claude Desktop, ChatGPT, IDE agents) to search and inspect public WAIMS publications, author profiles, and assessor-confirmed Qrate cards over JSON-RPC 2.0.

## Security & Read-Only Guarantees

- **Read-only only:** Exposes strictly 4 public read tools (`search_publications`, `get_publication`, `get_author`, `get_qrate_card`). Zero write tools exist.
- **API key + scope gated:** Authenticated via P7-T04 hashed partner API keys (`X-API-Key` or `Authorization: Bearer <key>`). Revoked keys are rejected immediately.
- **Public data only:** Never returns drafts, unpublished works, unconfirmed Qrate drafts, or private author emails/roles.
- **Rate limited:** Enforces both IP and per-API-key sliding-window rate limits.

## Endpoint

- `POST /api/mcp` (JSON-RPC 2.0, MCP protocol `2024-11-05`)

## Tools

| Tool | Required Scope | Description |
|---|---|---|
| `search_publications` | `search:read` (or `catalog:read`) | Search published books, articles & white papers (English & Hindi) |
| `get_publication` | `catalog:read` | Fetch published work details & confirmed Qrate summary by ID or slug |
| `get_author` | `authors:read` | Fetch public author profile & published works |
| `get_qrate_card` | `qrate:read` | Fetch assessor-confirmed Qrate card & dimension breakdown |

## Claude Desktop Example

Configure an MCP HTTP bridge pointing to `https://waims.org/api/mcp` with header `X-API-Key: <your-waims-partner-key>`.
