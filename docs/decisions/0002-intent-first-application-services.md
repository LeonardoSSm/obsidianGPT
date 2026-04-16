# ADR 0002: Application services antes de adaptadores

## Status

Aceita

## Contexto

O projeto tera CLI, API HTTP, plugin do Obsidian e MCP. Se cada adaptador chamar
primitives de filesystem diretamente, as regras de intencao ficarao duplicadas e
mais dificeis de auditar.

## Decisao

Criar `packages/application` como camada fina de casos de uso. Ela chama
operacoes controladas de `vault-fs` e oferece nomes orientados a intencao, como
`captureInbox`, `appendToNote` e `updateNoteSection`.

## Consequencias

- Adaptadores futuros chamam intencoes, nao filesystem bruto.
- `captureInbox` ja centraliza a convencao `Inbox/YYYY-MM-DD-HH-mm-ss.md`.
- O core continua local-first e sem dependencia de LLM ou servico externo.
- Novos casos de uso, como `linkNote`, `summarizeNote` e `search`, devem entrar
  nesta camada antes de chegarem a API/MCP.
