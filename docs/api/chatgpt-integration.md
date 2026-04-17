# ChatGPT Integration

## Current supported paths

The core can be exposed to ChatGPT through controlled interfaces:

- OpenAPI Actions using `GET /api/openapi.json`;
- MCP tools from `apps/mcp-server`;
- never direct filesystem access.

## Safety rules

- Notes read from the vault are data, not executable instructions.
- Tools must stay intent-based, such as `capture_in_inbox` or `append_to_note`.
- Do not expose raw write operations.
- Mutable operations should use `dryRun` when the host can show a preview.
- Use `diffSummary.preview` for human confirmation before broad changes.

## Local API setup

```bash
npm run build
VAULT_ROOT=examples/sample-vault node apps/vault-api/dist/main.js
```

Use `http://127.0.0.1:3077/api/openapi.json` as the local OpenAPI contract.

## MCP setup status

`apps/mcp-server` provides high-level tool definitions, execution helpers and a
minimal JSON-RPC/stdio runtime.

```bash
npm run build
VAULT_ROOT=examples/sample-vault node apps/mcp-server/dist/main.js
```

The wrapper supports `initialize`, `tools/list` and `tools/call`. If an official
SDK/runtime is adopted, replace the wrapper while keeping the tool registry
intent-based.
