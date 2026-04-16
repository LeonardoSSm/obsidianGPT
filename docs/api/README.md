# API

A API HTTP local entra em fase posterior. O core atual ja retorna contratos de
resultado compativeis com endpoints futuros:

- `success`
- `operationId`
- `dryRun`
- `affectedFiles`
- `diffSummary`
- `warnings`
- `result`

## Endpoints implementados

- `GET /api/health`
- `GET /api/config/public`
- `GET /api/openapi.json`
- `GET /api/notes/read?path=...`
- `POST /api/capture`
- `POST /api/notes/create`
- `POST /api/notes/create-from-template`
- `POST /api/daily/create`
- `POST /api/notes/append`
- `POST /api/notes/update-section`
- `POST /api/notes/link`
- `GET /api/notes/suggest-links?path=...`
- `POST /api/notes/trash`
- `POST /api/notes/summarize`
- `GET /api/search?q=...`
- `POST /api/folders/create`
- `GET /api/audit/logs`
- `GET /api/metrics`

Rotas mutaveis usam validacao manual de payload, operacoes de intencao e rate
limit simples por janela.

Operacoes sensiveis devem ser chamadas primeiro com `dryRun: true`. A resposta
inclui `confirmation.token` quando a mutacao exige confirmacao explicita. A
execucao real deve reenviar o mesmo payload com `dryRun: false` e
`confirmationToken`.

`POST /api/notes/trash` move notas para `Archive/_Trash` e nao executa hard
delete.

Snapshots Git podem ser ativados no servidor com `GIT_SNAPSHOT_ENABLED=true`;
por padrao o snapshotter e no-op.

O OpenAPI minimo e servido pela API em `GET /api/openapi.json`.
