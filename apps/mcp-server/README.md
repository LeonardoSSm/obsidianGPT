# mcp-server

Servidor MCP planejado para fase posterior. Nao deve expor filesystem bruto.

## Tools permitidas no futuro

- `capture_in_inbox`
- `create_note_from_template`
- `append_to_note`
- `update_note_section`
- `read_note`
- `search_notes`
- `link_notes`
- `summarize_note`
- `create_folder`

Todas devem chamar a camada `application`, nunca filesystem bruto.

## Estado atual

O app ja possui definicoes de tools e executor testavel em `src/tools.ts`.
Ainda falta plugar um runtime MCP/stdio especifico.
