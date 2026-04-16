# obsidian-plugin

Plugin do Obsidian. A implementacao deve chamar operacoes de alto nivel e exibir
preview/diff antes de mudancas amplas.

## Comandos MVP planejados

- Capture selection to Inbox -> `POST /api/capture`
- Append selection under heading -> `POST /api/notes/append`
- Create note from template -> `POST /api/notes/create-from-template`
- Link current note to another -> `POST /api/notes/link`
- Summarize current note -> `POST /api/notes/summarize`
- Search notes -> `GET /api/search`
- Open audit panel -> `GET /api/audit/logs`

O plugin nao deve escrever diretamente no filesystem do vault.

## Implementado

- Settings para URL da API local.
- Capture selection to Inbox.
- Append selection under heading.
- Summarize current note.
- Open audit panel com resumo simples.

Ainda faltam preview/diff visual e fluxos de escolha de nota/template.
