# obsidian-vault-bridge

Ponte local-first entre um vault do Obsidian e interfaces externas controladas.
O foco inicial e Markdown puro, seguranca de path, auditabilidade e evolucao por
fases ate API local, plugin do Obsidian, MCP e mensageria opcional.

## Principios do lote atual

- O vault local e a fonte da verdade.
- O core nao depende de SaaS, banco, WhatsApp ou API externa.
- Toda escrita precisa ser validada, auditavel e reversivel.
- O MVP nao expoe escrita bruta de filesystem para LLM.
- O trabalho comeca por dominio, seguranca e testes.

## Estrutura

```text
apps/
  vault-api/
  obsidian-plugin/
  cli/
  mcp-server/
  transport-gateway/
  whatsapp-gateway/
packages/
  shared-types/
  domain/
  security/
  vault-fs/
  markdown-engine/
  template-engine/
  audit/
  search-index/
  application/
  test-utils/
docs/
  decisions/
examples/
  sample-vault/
```

## Scripts

```bash
npm install
npm test
npm run build
```

O repositorio declara `pnpm-workspace.yaml` e `packageManager: pnpm`, mas os
scripts tambem funcionam via npm workspaces enquanto `pnpm` nao estiver
instalado no ambiente.

## Docker

```bash
docker compose up --build
```

Por padrao, o compose usa `examples/sample-vault`. Para montar um vault real,
defina `OBSIDIAN_VAULT_PATH`. Veja [docs/deployment/docker.md](docs/deployment/docker.md).

## Primeiras capacidades implementadas

- Normalizacao e validacao de paths relativos do vault.
- Bloqueio de `..`, paths absolutos, extensoes fora de `.md` e caracteres
  invalidos.
- Resolucao segura contra escape por symlink em ancestrais existentes.
- Parser e renderizador minimalista de frontmatter Markdown.
- Leitura de nota Markdown.
- Criacao de nota Markdown com frontmatter padrao.
- `dryRun` para criacao de nota.
- Escrita atomica com arquivo temporario e rename.
- Audit log JSONL em `System/audit.log.jsonl`.
- Sample vault para testes e demonstracao.
- Criacao de pastas com politica de path.
- Append em notas, com suporte a heading.
- Atualizacao de secao por heading nos modos `replace`, `append` e `prepend`.
- Application service com `captureInbox`.
- Template engine com placeholders `{{variavel}}` e validacao de variaveis.
- Criacao de nota a partir de template do vault.
- Busca lexical por arquivo, titulo, tags, headings e corpo.
- Listagem segura de notas Markdown dentro do vault.
- API HTTP local com endpoints de intencao do MVP.
- CLI local para exercitar read/capture/create/append/search/folder create.
- Leitura de audit log via pacote `audit`.
- Snapshotter opcional para Git, desativado por padrao.
- OpenAPI servido em `GET /api/openapi.json`.
- `diffSummary.preview` com preview textual de mutacoes.
- Locks em memoria por alvo de escrita.
- Confirmacao explicita para mover notas para a lixeira logica
  `Archive/_Trash`.
- Metricas basicas da API e header `x-request-id`.
- Plugin Obsidian MVP com comandos chamando a API local, busca, auditoria e
  lixeira com preview.
- Sugestao de links por heuristica lexical.
- Daily note via template padrao.
- MCP tools de alto nivel com runtime JSON-RPC/stdio minimo.
- Transport adapter generico com parser, executor de comandos e idempotencia em
  memoria.
- Fila persistente simples para mensagens de transporte.
- WhatsApp Cloud adapter opcional mapeando webhook para `TransportMessage`.
- `whatsapp-gateway` self-hosted com portas, parser, allowlist, rate limit,
  sessao local, deduplicacao persistente, historico recente e API admin.

## Exemplo rapido

```ts
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";

const vault = new VaultFileSystem({
  rootPath: "examples/sample-vault",
});

await vault.createMarkdownNote({
  path: "Projects/Obsidian Bridge.md",
  title: "Obsidian Bridge",
  type: "project",
  source: "manual",
  body: "## Resumo\n\nProjeto local-first.",
});

const note = await vault.readNote("Projects/Obsidian Bridge.md");
console.log(note.frontmatter.title);
```

## Proximos lotes

1. Substituir o runtime MCP minimo por SDK oficial, se uma dependencia for
   escolhida.
2. Plugar a dependencia Baileys real atras de `WhatsAppEnginePort`.
3. Validar assinatura real do WhatsApp Cloud API no adapter opcional.
4. Implementar download seguro de midia para storage temporario protegido.
5. Adicionar testes E2E com API + plugin real em um vault temporario.
6. Criar empacotamento de release para instalar o plugin no Obsidian.
