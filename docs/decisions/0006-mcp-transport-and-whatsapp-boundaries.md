# ADR 0006: MCP, transporte e limite do WhatsApp

## Status

Aceita

## Contexto

As fases posteriores precisam expor o core para hosts MCP e mensageria, mas a
documentacao proibe acoplar o core a WhatsApp ou filesystem bruto.

## Decisao

Criar um MCP inicial como registry de tools de alto nivel com runtime
JSON-RPC/stdio minimo e um `transport-gateway` com contrato generico, parser de
comandos, fila persistente e processor. WhatsApp permanece opcional e entra como
adapter que implementa `TransportProvider` ou como app self-hosted
`whatsapp-gateway` atras de `WhatsAppEnginePort`.

## Consequencias

- MCP e transporte chamam application services.
- O core nao conhece WhatsApp.
- O runtime MCP minimo pode ser trocado por SDK oficial sem reescrever tools.
- Baileys fica isolado em infraestrutura, sem contaminar parser, roteador ou
  core bridge.
- A integracao real de WhatsApp ainda depende de custo, credenciais, assinatura
  de webhook e requisitos oficiais estarem claros.
