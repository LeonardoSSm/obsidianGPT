# ADR 0005: OpenAPI, preview de diff, locks e plugin como adaptador

## Status

Aceita

## Contexto

Com API local e CLI funcionando, o plugin do Obsidian precisa de contratos
claros e o core precisa reduzir riscos de mutacao concorrente ou opaca.

## Decisao

Servir um OpenAPI minimo em `GET /api/openapi.json`, adicionar preview textual
em `diffSummary.preview`, serializar escritas por alvo com lock em memoria e
iniciar o plugin do Obsidian como adaptador da API local.

## Consequencias

- O plugin passa a depender do contrato HTTP, nao de acesso direto ao vault.
- Dry-run e respostas mutaveis carregam preview textual reutilizavel por UI.
- Locks reduzem colisao de escrita dentro do mesmo processo.
- Confirmacoes visuais e diff UI ainda devem ser implementados antes de
  operacoes amplas.
