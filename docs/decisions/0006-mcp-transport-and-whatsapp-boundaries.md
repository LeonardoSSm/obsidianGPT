# ADR 0006: MCP, transporte e limite do WhatsApp

## Status

Aceita

## Contexto

As fases posteriores precisam expor o core para hosts MCP e mensageria, mas a
documentacao proibe acoplar o core a WhatsApp ou filesystem bruto.

## Decisao

Criar um MCP inicial como registry de tools de alto nivel e um
`transport-gateway` com contrato generico, parser de comandos e deduplicacao.
WhatsApp permanece documentado como adaptador opcional futuro.

## Consequencias

- MCP e transporte chamam application services.
- O core nao conhece WhatsApp.
- A integracao real de WhatsApp so entra depois de custo, credenciais e
  requisitos oficiais estarem claros.
