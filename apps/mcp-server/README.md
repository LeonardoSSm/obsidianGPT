# mcp-server

Servidor MCP local-first. Nao expoe filesystem bruto.

## Tools permitidas

- `capture_in_inbox`
- `create_note_from_template`
- `append_to_note`
- `update_note_section`
- `read_note`
- `search_notes`
- `link_notes`
- `summarize_note`
- `create_folder`
- `suggest_links`
- `move_note_to_trash`

Todas devem chamar a camada `application`, nunca filesystem bruto.

## Estado atual

O app possui definicoes de tools, executor testavel e runtime JSON-RPC/stdio
minimo. O binario `obsidian-vault-bridge-mcp` usa `VAULT_ROOT` para abrir o
vault alvo.

```bash
VAULT_ROOT=examples/sample-vault node apps/mcp-server/dist/main.js
```

O runtime minimo implementa:

- `initialize`
- `notifications/initialized`
- `tools/list`
- `tools/call`

Se um SDK MCP oficial for escolhido, ele deve substituir apenas o wrapper
stdio, mantendo `src/tools.ts` como fonte das intencoes permitidas.
