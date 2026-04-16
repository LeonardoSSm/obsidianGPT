# ADR 0001: Monorepo local-first com core Markdown

## Status

Aceita

## Contexto

O projeto precisa nascer como uma ponte segura entre um vault do Obsidian e
interfaces externas futuras. O core deve funcionar sem SaaS pago, sem banco de
dados e sem depender de WhatsApp, OpenAI API ou qualquer servico remoto.

## Decisao

Criar um monorepo TypeScript com separacao explicita entre tipos, dominio,
seguranca, filesystem do vault, engine Markdown e auditoria. A primeira entrega
implementa somente primitives locais:

- validacao de paths relativos ao vault;
- leitura de notas `.md`;
- criacao de notas `.md` com frontmatter;
- escrita atomica;
- audit log local;
- testes unitarios.

## Consequencias

- A regra de negocio fica fora de adaptadores de API, plugin, MCP ou transporte.
- O projeto pode evoluir para HTTP, Obsidian plugin e MCP sem reescrever o core.
- A validacao de path vira dependencia obrigatoria de qualquer escrita futura.
- Integracoes pagas ou remotas entram apenas como adaptadores opcionais.
