# AGENTS.md

## Projeto
obsidian-vault-bridge

## Missão
Implementar uma ponte local-first entre um vault do Obsidian e interfaces externas controladas, com foco em Markdown, segurança, auditabilidade e evolução por fases até MCP e mensageria opcional.

## Regras inegociáveis
- Não copiar código de terceiros.
- Pode consultar documentação oficial e repositórios de referência apenas como estudo.
- O núcleo deve funcionar sem SaaS pago.
- O vault é a fonte da verdade.
- Toda escrita deve ser validada, auditável e reversível.
- Nenhuma ferramenta para LLM pode expor acesso bruto ao filesystem.
- Não implementar hard delete no MVP.
- Começar pelo domínio e pelos testes.

## Ordem de implementação
1. monorepo e estrutura base
2. shared-types
3. domain
4. security
5. vault-fs
6. markdown-engine
7. audit
8. application services
9. API local
10. plugin do Obsidian
11. hardening
12. MCP server
13. transport adapter
14. WhatsApp opcional

## Estrutura esperada
- apps/vault-api
- apps/obsidian-plugin
- apps/cli
- apps/mcp-server
- apps/transport-gateway
- packages/shared-types
- packages/domain
- packages/security
- packages/vault-fs
- packages/markdown-engine
- packages/template-engine
- packages/audit
- packages/search-index
- packages/application
- packages/test-utils

## Segurança obrigatória
- normalizar paths
- bloquear `..`
- bloquear path absoluto
- bloquear symlink escape
- permitir escrita apenas dentro do root configurado
- permitir escrita apenas em `.md` no MVP
- escrita atômica
- audit logs
- dry-run
- snapshot local antes de mutações
- confirmações explícitas para ações destrutivas ou em lote

## Ferramentas permitidas
- TypeScript
- Node.js
- pnpm
- Vitest
- ESLint
- Prettier
- API oficial do Obsidian
- SDK oficial do MCP em fase posterior

## O que não fazer
- não usar boilerplate pronto como produto final
- não acoplar WhatsApp ao core
- não usar banco antes de provar necessidade
- não expor endpoint genérico de escrita arbitrária
- não esconder mudanças do usuário
- não começar pelo frontend

## Primeira entrega
- monorepo inicializado
- sample-vault criado
- políticas seguras de path implementadas
- leitura de nota Markdown
- criação de nota Markdown com frontmatter
- testes unitários passando
- README inicial
- ADR com decisões do lote 1

## Critério de qualidade
- funções pequenas
- contratos explícitos
- erros tipados
- testes legíveis
- zero side effects ocultos
- documentação atualizada a cada lote
