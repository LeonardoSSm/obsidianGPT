# ADR 0004: API local, CLI e hardening inicial

## Status

Aceita

## Contexto

Depois do core e dos application services, o projeto precisa de uma interface
local para uso real e testes de integracao. Ao mesmo tempo, mutacoes devem
continuar auditaveis e preparadas para snapshots.

## Decisao

Implementar a API HTTP local com Node `http` e validacao manual de payloads,
sem endpoint generico de escrita. Implementar CLI local chamando a camada
`application`. Adicionar leitura de audit log e `Snapshotter` opcional, com
`NoopSnapshotter` como padrao.

## Consequencias

- A API expoe intencoes controladas, nao filesystem bruto.
- A CLI exercita o mesmo caminho que futuros adaptadores.
- Snapshots Git ficam preparados, mas desativados por padrao para evitar
  commits inesperados.
- Plugin Obsidian e MCP devem ser adaptadores sobre API/application.
