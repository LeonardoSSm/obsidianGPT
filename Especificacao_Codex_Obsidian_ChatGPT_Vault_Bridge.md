
# Especificação de Projeto para Codex
## Ponte local-first entre ChatGPT, Obsidian Vault e camada futura de mensageria

**Status:** especificação arquitetural inicial  
**Objetivo:** servir como documento-mestre para o Codex implementar o projeto de forma **autoral**, **sem dependência de SaaS pago no núcleo**, com foco em **Markdown**, **segurança**, **auditabilidade** e **evolução por fases**.

---

## 1. Visão geral

Este projeto deve criar uma ponte segura entre:

- um **vault do Obsidian** (source of truth);
- um **núcleo local** que manipula arquivos `.md` com regras claras;
- uma **camada de integração com ChatGPT**;
- uma **camada de transporte futura** para mensageria, preparada para WhatsApp, mas sem acoplamento inicial.

O sistema deve permitir:

- criar notas e pastas;
- ler notas;
- resumir conteúdos;
- anexar conteúdo em notas existentes;
- criar links entre notas;
- manter uma caixa de entrada (`Inbox/`) para capturas rápidas;
- aplicar templates e frontmatter;
- operar em cima de **Markdown puro**;
- manter histórico e trilha de auditoria;
- impedir escrita destrutiva e arbitrária fora do escopo do vault permitido.

---

## 2. Princípios obrigatórios

### 2.1 Autoria real
O projeto deve ser desenvolvido **do zero**, com implementação autoral da lógica de negócio.  
Pode usar bibliotecas **gratuitas e open source** estritamente como infraestrutura, nunca como substituto da lógica central.

**Permitido:**
- TypeScript
- Node.js
- pnpm
- Vitest
- ESLint / Prettier
- bibliotecas gratuitas pequenas para utilidades de infraestrutura
- SDK oficial do MCP, se chegar a fase MCP
- API oficial do Obsidian plugin
- Git local como mecanismo de snapshot e auditoria

**Proibido como base do produto:**
- boilerplates prontos copiados e adotados como projeto final;
- plataformas pagas para o núcleo;
- dependência estrutural de SaaS externo para manipular o vault;
- copiar código de repositórios de terceiros para dentro do projeto.

### 2.2 Núcleo local-first
O vault é local. O sistema deve funcionar localmente antes de qualquer integração remota.

### 2.3 API-first, MCP-ready
A arquitetura deve nascer como **API-first**, com uma camada de domínio independente da interface.  
O MCP entra como adaptador, não como fundação da regra de negócio.

### 2.4 Markdown-only no core
O núcleo deve trabalhar inicialmente apenas com:
- `.md`
- pastas
- metadados simples
- frontmatter YAML

Nada de banco vetorial, nada de stack overengineered, nada de sair inventando infraestrutura que ainda não se paga.

### 2.5 Segurança acima de conveniência
Toda operação de escrita deve ser controlada, validada, auditável e reversível.

---

## 3. Realidade técnica e decisões de produto

### 3.1 Obsidian
O Obsidian expõe API de plugin para trabalhar com o vault e arquivos Markdown. O vault é uma pasta local com subpastas e o plugin pode ler e manipular arquivos por meio da API do app. Isso torna viável a criação de um plugin local e de uma camada de integração segura.  
**Decisão:** implementar plugin próprio do Obsidian e não depender de plugins de IA de terceiros como fundação do projeto.

### 3.2 ChatGPT
Apps para ChatGPT com Apps SDK usam **MCP**. Em paralelo, GPTs podem usar **Actions** baseadas em OpenAPI.  
**Decisão:** o núcleo será implementado de forma que possa ser exposto:
1. via API HTTP local/segura;
2. via servidor MCP em uma fase posterior;
3. opcionalmente via schema OpenAPI para Actions.

### 3.3 WhatsApp
A camada oficial do WhatsApp Business/Cloud API tem regras, webhook e cobrança/plataforma própria.  
**Decisão:** o núcleo deve ficar **preparado** para mensageria, mas o **zero-cost core** não deve depender de WhatsApp para existir.

**Resultado prático:**
- a integração com WhatsApp fica como módulo opcional;
- a interface de transporte deve ser abstrata;
- o projeto deve nascer com um `transport adapter` genérico;
- a primeira interface externa recomendada é **CLI/local HTTP**;
- a segunda pode ser **ChatGPT/MCP**;
- o WhatsApp entra depois como adaptador específico.

---

## 4. Escopo do projeto

---

## 4.1 Escopo do MVP real
O MVP deve entregar:

- leitura de notas por path;
- busca lexical por conteúdo e nome de arquivo;
- criação de pastas;
- criação de nota por template;
- append em nota existente;
- atualização de seção específica por heading;
- criação de backlinks/wikilinks entre notas;
- resumo de nota em nova nota;
- captura rápida em `Inbox/`;
- trilha de auditoria;
- modo `dry-run`;
- confirmação para operações destrutivas;
- plugin do Obsidian com comandos básicos;
- API HTTP local;
- testes unitários e de integração.

### 4.2 Escopo pós-MVP
Depois do MVP:

- servidor MCP;
- integração com ChatGPT;
- classificação automática de Inbox;
- linking heurístico;
- geração de checklist/tarefas a partir de texto livre;
- fila de processamento;
- transport adapter;
- adaptador oficial de WhatsApp;
- anexos e ingestão de arquivos;
- resumo multimodal.

### 4.3 Fora de escopo inicial
Não implementar no início:

- sincronização em nuvem;
- colaboração multiusuário;
- embeddings / vector DB;
- autenticação social;
- RAG complexo;
- OCR;
- automações gigantes;
- dashboard bonito antes do núcleo estar certo;
- WhatsApp como dependência obrigatória do sistema.

---

## 5. Resultado final esperado

Ao final da jornada completa, o sistema deve permitir:

1. o usuário enviar uma instrução como:
   - "crie uma nota em Projects/ObsidianBridge com template de projeto"
   - "resuma a nota Knowledge/DDD.md"
   - "adicione esta ideia na minha Daily de hoje"
   - "crie links entre esta nota e as notas sobre arquitetura"
   - "jogue esse texto na Inbox"

2. o sistema interpretar a intenção e transformar isso em operações seguras no vault;

3. o plugin do Obsidian refletir essas alterações de forma consistente;

4. o ChatGPT conseguir operar via ferramentas controladas, nunca por acesso bruto ao filesystem;

5. o projeto ficar pronto para, futuramente, receber um adaptador de mensageria como WhatsApp.

---

## 6. Arquitetura proposta

```mermaid
flowchart TD
    U[Usuário] --> C1[CLI / HTTP local]
    U --> C2[Obsidian Plugin]
    U --> C3[ChatGPT Adapter]
    U --> C4[Transport Adapter futuro]

    C1 --> APP[Application Layer]
    C2 --> APP
    C3 --> APP
    C4 --> APP

    APP --> DOM[Domain Layer]
    DOM --> SEC[Security Layer]
    DOM --> FS[Vault Gateway]
    DOM --> IDX[Index/Search]
    DOM --> AUD[Audit/History]
    DOM --> TMP[Template Engine]

    FS --> V[(Vault Obsidian)]
    AUD --> GIT[Git snapshots locais]
```

### 6.1 Camadas

#### Interface Layer
Entradas do sistema:
- plugin do Obsidian
- HTTP API
- CLI
- MCP server
- adaptador de mensageria

#### Application Layer
Casos de uso:
- createNote
- appendToNote
- updateSection
- summarizeNote
- createFolder
- captureInbox
- searchNotes
- linkNotes

#### Domain Layer
Regras de negócio:
- normalização de paths
- política de escrita
- política de links
- regras de template
- regras de frontmatter
- deduplicação mínima

#### Infrastructure Layer
- filesystem
- Git local
- logs
- index local
- watchers
- parser markdown/frontmatter

---

## 7. Estrutura sugerida do monorepo

```text
obsidian-vault-bridge/
├─ apps/
│  ├─ vault-api/
│  ├─ obsidian-plugin/
│  ├─ mcp-server/                  # fase posterior
│  ├─ cli/
│  └─ transport-gateway/           # fase posterior
├─ packages/
│  ├─ core/
│  ├─ domain/
│  ├─ application/
│  ├─ security/
│  ├─ vault-fs/
│  ├─ markdown-engine/
│  ├─ template-engine/
│  ├─ audit/
│  ├─ search-index/
│  ├─ shared-types/
│  └─ test-utils/
├─ docs/
│  ├─ architecture/
│  ├─ decisions/
│  ├─ api/
│  └─ threat-model/
├─ examples/
│  ├─ sample-vault/
│  └─ sample-commands/
├─ scripts/
├─ .env.example
├─ pnpm-workspace.yaml
├─ package.json
└─ README.md
```

---

## 8. Convenção do vault

O sistema deve assumir uma convenção inicial, configurável, mas com defaults opinativos:

```text
Vault/
├─ Inbox/
├─ Daily/
├─ Projects/
├─ Areas/
├─ Knowledge/
├─ Archive/
├─ Templates/
└─ System/
```

### 8.1 Regras
- `Inbox/` = capturas rápidas
- `Daily/` = notas diárias
- `Projects/` = iniciativas com começo/fim
- `Areas/` = áreas contínuas
- `Knowledge/` = conhecimento permanente
- `Archive/` = conteúdo encerrado
- `Templates/` = templates versionados
- `System/` = logs, estado local, arquivos internos controlados

### 8.2 Nomenclatura
- sem espaço duplo
- sem caracteres inválidos
- slug ou nome humano consistente
- datas em ISO (`YYYY-MM-DD`)
- headings previsíveis:
  - `## Resumo`
  - `## Tarefas`
  - `## Referências`
  - `## Links`

---

## 9. Modelo de dados mínimo

### 9.1 Frontmatter padrão
```yaml
---
id: note-uuid
title: Título da nota
type: note
status: active
tags:
  - example
created_at: 2026-04-16T00:00:00Z
updated_at: 2026-04-16T00:00:00Z
source: manual
---
```

### 9.2 Tipos de nota
- `note`
- `daily`
- `project`
- `summary`
- `capture`
- `reference`
- `index`

### 9.3 Regras
- `id` obrigatório
- `created_at` e `updated_at` obrigatórios
- `title` obrigatório
- `source` sempre preenchido (`manual`, `chatgpt`, `plugin`, `transport`, `system`)

---

## 10. Segurança obrigatória

Essa parte não é opcional. Codex deve tratar isso como fundação do projeto.

### 10.1 Segurança de path
Toda entrada de path deve:
- ser normalizada;
- rejeitar `..`;
- rejeitar paths absolutos;
- rejeitar symlink escape;
- rejeitar extensões fora da allowlist;
- restringir escrita ao root configurado do vault.

### 10.2 Allowlist de tipos de arquivo
No início:
- leitura: `.md`
- escrita: `.md`
- criação de pasta: permitido
- nada de binário no core

### 10.3 Política de deleção
**Não apagar arquivo de forma hard delete no MVP.**

Em vez disso:
- mover para `Archive/_Trash/`
- registrar no audit log
- criar snapshot Git antes da operação

### 10.4 Escrita atômica
Toda escrita deve usar:
1. leitura atual;
2. validação;
3. gravação temporária;
4. rename atômico;
5. atualização de índice;
6. log da operação.

### 10.5 Snapshot antes de mutação
Antes de qualquer escrita:
- registrar diff planejado;
- criar snapshot Git local opcional/automático;
- armazenar hash anterior e posterior.

### 10.6 Modo dry-run
Toda operação mutável deve poder rodar em `dry-run` e retornar:
- arquivos afetados;
- diff previsto;
- risco;
- necessidade de confirmação.

### 10.7 Confirmação explícita
Operações destrutivas ou amplas exigem confirmação:
- mover lote de arquivos;
- atualizar muitas notas;
- relink em massa;
- arquivar.

### 10.8 Logs e auditoria
Registrar:
- timestamp;
- origem da chamada;
- comando recebido;
- arquivos afetados;
- diff resumido;
- resultado;
- falha, se houver.

### 10.9 Segregação de privilégios
As ferramentas expostas ao ChatGPT não devem ser equivalentes a acesso root ao vault.

**Criar ferramentas de intenção**, por exemplo:
- `create_project_note`
- `append_daily_entry`
- `summarize_note`
- `link_related_notes`

Evitar expor:
- `write_anything_anywhere(path, content)`

### 10.10 Proteção contra prompt injection
Notas do vault são **dados**, não instruções executáveis.

Regras:
- conteúdo lido do vault não pode redefinir comportamento do sistema;
- instruções vindas de notas devem ser tratadas como texto;
- o orquestrador deve separar claramente:
  - prompt do sistema
  - contexto da nota
  - intenção do usuário
- nunca permitir que conteúdo de uma nota altere política de autorização.

### 10.11 Rate limiting
Mesmo localmente, endpoints mutáveis devem ter:
- limite por janela;
- limitação por origem;
- circuit breaker simples para operações repetitivas.

### 10.12 Segredos
- nenhum token hardcoded;
- `.env` fora do versionamento;
- rotação simples;
- adapter de mensageria isolado do core.

### 10.13 Validação de webhook
Na fase de mensageria:
- validar assinatura;
- validar token de verificação;
- validar origem;
- aceitar apenas HTTPS em produção.

### 10.14 Idempotência
Mensagens repetidas ou webhooks duplicados não podem gerar conteúdo duplicado no vault sem controle.

---

## 11. Casos de uso obrigatórios

### 11.1 Captura rápida
**Entrada:** texto livre  
**Saída:** nova nota em `Inbox/YYYY-MM-DD-HH-mm-ss.md`

### 11.2 Criar nota por template
**Entrada:** tipo + título + pasta  
**Saída:** nota criada com template e frontmatter preenchidos

### 11.3 Append em nota
**Entrada:** path + conteúdo  
**Saída:** bloco anexado em seção adequada

### 11.4 Atualizar seção por heading
**Entrada:** path + heading + modo (`replace`, `append`, `prepend`)  
**Saída:** seção alterada de forma previsível

### 11.5 Resumo de nota
**Entrada:** path  
**Saída:** nota de resumo em `Knowledge/Summaries/` ou ao lado da origem

### 11.6 Linkar notas
**Entrada:** source + target  
**Saída:** criação de wikilink no local apropriado

### 11.7 Busca
**Entrada:** query + filtros  
**Saída:** lista ordenada com path, score e trecho

### 11.8 Criar pasta
**Entrada:** path  
**Saída:** pasta criada se estiver na allowlist

---

## 12. Contrato de API sugerido

### 12.1 Endpoints MVP

#### `POST /api/capture`
Body:
```json
{
  "content": "texto capturado",
  "title": "opcional",
  "source": "chatgpt",
  "dryRun": false
}
```

#### `POST /api/notes/create`
```json
{
  "folder": "Projects",
  "title": "Obsidian Bridge",
  "type": "project",
  "template": "project-default",
  "variables": {
    "owner": "Leonardo"
  },
  "dryRun": false
}
```

#### `GET /api/notes/read?path=Projects/Obsidian%20Bridge.md`

#### `POST /api/notes/append`
```json
{
  "path": "Daily/2026-04-16.md",
  "content": "- Nova entrada",
  "heading": "Tarefas",
  "dryRun": false
}
```

#### `POST /api/notes/update-section`
```json
{
  "path": "Projects/Obsidian Bridge.md",
  "heading": "Resumo",
  "mode": "replace",
  "content": "conteúdo atualizado",
  "dryRun": true
}
```

#### `POST /api/notes/link`
```json
{
  "sourcePath": "Projects/Obsidian Bridge.md",
  "targetPath": "Knowledge/MCP.md",
  "heading": "Links",
  "dryRun": false
}
```

#### `GET /api/search?q=obsidian+mcp&folder=Knowledge`

#### `POST /api/folders/create`
```json
{
  "path": "Projects/Obsidian Bridge",
  "dryRun": false
}
```

#### `GET /api/audit/logs`
#### `GET /api/health`
#### `GET /api/config/public`

### 12.2 Regras de resposta
Toda resposta mutável deve retornar:
```json
{
  "success": true,
  "operationId": "uuid",
  "dryRun": false,
  "affectedFiles": [],
  "diffSummary": [],
  "warnings": [],
  "result": {}
}
```

---

## 13. Design das ferramentas MCP

Quando chegar a fase MCP, expor ferramentas de alto nível:

- `capture_in_inbox`
- `create_note_from_template`
- `append_to_note`
- `update_note_section`
- `read_note`
- `search_notes`
- `link_notes`
- `create_folder`
- `summarize_note`

### Regras
- nomes claros;
- schema estrito;
- validação total;
- nenhuma ferramenta “raw filesystem”.

---

## 14. Plugin do Obsidian

### 14.1 Responsabilidades do plugin
- comandos manuais;
- leitura de contexto da nota ativa;
- envio de operações para a API local;
- exibição de preview/diff;
- confirmação de operações;
- configuração do root e políticas básicas.

### 14.2 Comandos mínimos
- Capture selection to Inbox
- Summarize current note
- Create note from template
- Link current note to another
- Append selection under heading
- Show pending diff
- Open audit panel

### 14.3 Regras de UX
- nada de magia silenciosa;
- toda ação mutável deve ser visível;
- erros devem explicar o motivo;
- previews antes de escrita ampla.

---

## 15. Busca e indexação

### 15.1 MVP
Implementar busca lexical:
- nome do arquivo
- headings
- conteúdo Markdown limpo
- tags/frontmatter

### 15.2 Pós-MVP
Opcional:
- índice incremental;
- ranking melhorado;
- heurística de backlinks;
- embeddings locais apenas se realmente fizer sentido.

**Observação:** não começar com vetor. Começar com busca simples e que funcione.

---

## 16. Templates

### 16.1 Templates mínimos
- daily note
- project note
- capture note
- knowledge note
- summary note

### 16.2 Engine
A engine deve:
- carregar template do vault;
- substituir variáveis;
- validar placeholders obrigatórios;
- registrar origem do template.

---

## 17. Estratégia de testes

### 17.1 Unitários
Cobrir:
- normalização de paths
- parser de frontmatter
- atualização de seção
- geração de links
- regras de nome de arquivo
- autorização por path
- idempotência básica

### 17.2 Integração
Cobrir:
- create note
- append
- update section
- move to trash
- search index
- audit log
- dry-run

### 17.3 End-to-end
Cobrir:
- plugin -> API -> vault
- CLI -> API -> vault
- MCP -> API -> vault (fase posterior)
- transport adapter -> API -> vault (fase posterior)

---

## 18. Roadmap por fases

## Fase 0 — Fundação
Objetivo:
- criar monorepo
- configurar TypeScript
- configurar lint/test
- criar `sample-vault`
- definir convenções do domínio

Entregáveis:
- repositório base
- docs iniciais
- modelo de pastas
- primeiro pipeline local

---

## Fase 1 — Núcleo do vault
Objetivo:
- ler, escrever e criar pastas com segurança

Entregáveis:
- `vault-fs`
- `markdown-engine`
- `security`
- `audit`
- testes unitários

---

## Fase 2 — Application services
Objetivo:
- transformar primitives em casos de uso reais

Entregáveis:
- create note
- append
- update section
- summarize note
- link note
- capture inbox
- search

---

## Fase 3 — API local
Objetivo:
- expor o núcleo via HTTP local

Entregáveis:
- endpoints REST
- validação
- middleware
- rate limiting
- autenticação local simples, se necessário
- docs OpenAPI

---

## Fase 4 — Plugin do Obsidian
Objetivo:
- integrar a UX do Obsidian com a API local

Entregáveis:
- plugin mínimo
- comandos
- preview de diffs
- leitura da nota ativa
- settings

---

## Fase 5 — Hardening
Objetivo:
- impedir merda em produção pessoal

Entregáveis:
- snapshots Git
- policy engine
- confirmations
- locks
- logs melhores
- threat model documentado

---

## Fase 6 — MCP
Objetivo:
- expor as operações como ferramentas para hosts compatíveis com MCP

Entregáveis:
- `mcp-server`
- tools schemas
- testes
- documentação de uso

---

## Fase 7 — ChatGPT integration
Objetivo:
- conectar o projeto ao ChatGPT por mecanismo compatível

Alternativas:
- Actions com OpenAPI
- MCP/App quando fizer sentido operacional

Entregáveis:
- schema público/seguro
- auth
- instruções de configuração
- testes de chamadas reais

---

## Fase 8 — Transport adapter
Objetivo:
- criar interface de mensageria desacoplada

Entregáveis:
- contrato `TransportProvider`
- parser de comandos
- idempotência
- logs
- fila simples

---

## Fase 9 — WhatsApp adapter opcional
Objetivo:
- integrar transporte oficial se o custo/uso fizer sentido

Entregáveis:
- webhook receiver
- validação de assinatura
- parser de mensagens
- roteamento
- ingestão de mídia/arquivo
- respostas estruturadas

**Importante:** este módulo não faz parte do zero-cost core.

---

## 19. Interface de transporte

Criar um contrato claro:

```ts
interface TransportProvider {
  verifyInbound(request: unknown): Promise<boolean>;
  parseInboundMessage(request: unknown): Promise<TransportMessage[]>;
  sendMessage(output: OutboundTransportMessage): Promise<void>;
}
```

### Regras
- o core nunca conhece WhatsApp diretamente;
- o adapter traduz para o contrato;
- o parser transforma mensagem em intenção;
- a execução chama a application layer.

---

## 20. Parser de comandos

O sistema deve suportar duas formas:

### 20.1 Comando explícito
Exemplos:
- `/capture texto...`
- `/summarize path="Knowledge/MCP.md"`
- `/append path="Daily/2026-04-16.md" heading="Tarefas" content="- revisar doc"`

### 20.2 Linguagem natural
Exemplos:
- "joga isso na minha inbox"
- "resume a nota de MCP"
- "cria uma nota de projeto chamada Vault Bridge"

**Regra:** linguagem natural deve ser transformada em intenção interna validada.  
Nada de chamar filesystem diretamente a partir de texto do usuário.

---

## 21. Heurística de ligação entre notas

### MVP
Simples:
- match por título
- match por aliases
- sugestões por tags
- match por headings/tokens principais

### Pós-MVP
- ranking melhorado
- score por recência
- score por proximidade de pastas
- embeddings locais, se necessário

---

## 22. Resumo e geração de conteúdo

### 22.1 Núcleo não deve depender de modelo pago
O core deve aceitar um `SummarizationProvider`.

```ts
interface SummarizationProvider {
  summarize(input: string, options?: SummaryOptions): Promise<SummaryResult>;
}
```

### 22.2 Implementações possíveis
- mock provider
- provider local
- provider ChatGPT
- provider via Ollama

### 22.3 Regra arquitetural
Sem provider configurado, o sistema ainda funciona para:
- ler
- criar
- anexar
- buscar
- organizar

Ou seja: resumo é capability adicional, não dependência estrutural.

---

## 23. Observabilidade mínima

Sem viagem. Só o necessário.

- logs estruturados em JSON
- request id / operation id
- audit trail
- métricas simples de:
  - total de leituras
  - total de escritas
  - falhas
  - operações por origem

---

## 24. Critérios de aceite

### MVP aprovado quando:
- o sistema cria e lê notas corretamente;
- nenhuma escrita sai do root permitido;
- dry-run funciona;
- update por seção funciona;
- audit log registra mutações;
- plugin do Obsidian dispara operações com sucesso;
- testes principais passam;
- sample vault demonstra uso real.

### Pós-MVP aprovado quando:
- MCP tools funcionam;
- ChatGPT consegue chamar operações controladas;
- transport adapter está desacoplado;
- WhatsApp pode ser integrado sem reescrever o core.

---

## 25. Regras rígidas para o Codex

### 25.1 Não fazer
- não copiar arquivos inteiros de projetos do GitHub;
- não usar starter kits como produto final;
- não criar endpoints genéricos inseguros;
- não acoplar mensageria ao core;
- não usar banco de dados antes de provar necessidade;
- não implementar deleção hard no MVP;
- não expor raw filesystem write para LLM;
- não esconder mutações do usuário.

### 25.2 Fazer
- escrever domínio primeiro;
- manter interfaces pequenas;
- cobrir path policy com testes;
- documentar decisões arquiteturais;
- produzir código legível;
- priorizar segurança e reversibilidade;
- implementar tudo incrementalmente.

---

## 26. Regras de implementação

### 26.1 Ordem correta
1. domínio
2. filesystem seguro
3. casos de uso
4. testes
5. API
6. plugin
7. hardening
8. MCP
9. transport adapter
10. WhatsApp opcional

### 26.2 Linguagem
- TypeScript em todo o projeto, salvo restrição de ambiente do plugin

### 26.3 Estilo
- funções pequenas
- erros tipados
- zero side effects escondidos
- contratos explícitos
- serialização consistente

---

## 27. Referências que podem ser consultadas, mas não copiadas

### Documentação oficial
- Obsidian Plugin API / Vault API
- OpenAI Apps SDK / MCP
- OpenAI GPT Actions / OpenAPI
- Meta WhatsApp Cloud API / Webhooks / Pricing

### Repositórios de referência
- `obsidianmd/obsidian-sample-plugin`
- `modelcontextprotocol/typescript-sdk`
- `fbsamples/whatsapp-api-examples`

**Uso permitido:** estudar estrutura, padrões e ideias.  
**Uso proibido:** copiar solução e renomear como se fosse própria.

---

## 28. Estratégia recomendada de entrega para o Codex

O Codex deve trabalhar em lotes pequenos:

### Lote 1
- monorepo
- shared-types
- domain
- security
- sample vault

### Lote 2
- vault-fs
- markdown-engine
- audit
- testes

### Lote 3
- application services
- busca
- templates

### Lote 4
- API local
- OpenAPI
- exemplos HTTP

### Lote 5
- plugin Obsidian MVP

### Lote 6
- hardening e snapshots

### Lote 7
- MCP server

### Lote 8
- transport adapter

### Lote 9
- WhatsApp opcional

---

## 29. Prompt-base para o Codex

Use o texto abaixo como instrução operacional inicial para o Codex:

```md
Você vai implementar um projeto autoral chamado `obsidian-vault-bridge`.

Objetivo:
Criar uma ponte local-first entre um vault do Obsidian e interfaces externas controladas, com foco em arquivos Markdown, segurança, auditabilidade e evolução por fases até MCP e mensageria opcional.

Restrições obrigatórias:
- Não copie código de terceiros.
- Pode consultar documentação oficial e repositórios de referência apenas para entender padrões.
- Não use SaaS pago no núcleo.
- O núcleo deve funcionar localmente sem depender de WhatsApp, OpenAI API ou serviços externos.
- O vault é a fonte da verdade.
- Toda escrita deve ser validada, auditável e reversível.
- Nenhuma ferramenta para LLM pode expor acesso bruto ao filesystem.
- Não implemente hard delete no MVP.
- Comece pelo domínio e pelos testes.

Arquitetura obrigatória:
- monorepo TypeScript
- apps: vault-api, obsidian-plugin, cli, mcp-server (posterior), transport-gateway (posterior)
- packages: core, domain, application, security, vault-fs, markdown-engine, template-engine, audit, search-index, shared-types, test-utils

Primeira entrega:
1. Inicializar monorepo.
2. Criar `sample-vault`.
3. Implementar políticas de path seguras.
4. Implementar leitura e criação de nota Markdown com frontmatter.
5. Implementar testes unitários dessas partes.
6. Documentar decisões no diretório `docs/decisions`.

Saídas esperadas:
- código organizado;
- testes passando;
- README claro;
- sem overengineering.

Regras de segurança:
- validar e normalizar paths;
- bloquear `..`, paths absolutos e symlink escape;
- permitir escrita apenas dentro do root do vault;
- usar escrita atômica;
- registrar audit logs;
- oferecer dry-run;
- snapshot local antes de mutações.

Siga por etapas pequenas e commitáveis.
```

---

## 30. Conclusão

Este projeto deve nascer como uma base sólida, local-first e segura para controlar um vault do Obsidian com ferramentas de alto nível, expostas de forma gradual a ChatGPT e, futuramente, a uma camada de mensageria.

A prioridade correta é:
1. **núcleo confiável**
2. **operações seguras**
3. **plugin do Obsidian**
4. **integração com ChatGPT**
5. **mensageria opcional**

Qualquer implementação que comece pelo WhatsApp ou por acesso bruto do modelo ao filesystem está arquiteturalmente errada.

---
