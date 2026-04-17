# Architecture

O desenho inicial segue camadas pequenas:

- `shared-types`: contratos publicos compartilhados.
- `domain`: regras puras, erros tipados e defaults de nota.
- `security`: politica de path e resolucao segura dentro do vault.
- `markdown-engine`: parse e render de Markdown/frontmatter.
- `vault-fs`: gateway local para leitura e escrita segura.
- `audit`: trilha JSONL de operacoes mutaveis.
- `application`: futuros casos de uso de alto nivel.
- `template-engine`: render de templates Markdown com placeholders validados.
- `search-index`: busca lexical em memoria para o MVP.
- `mcp-server`: registro de ferramentas de intencao, sem filesystem cru.
- `transport-gateway`: parser/executor de comandos para provedores opcionais.
- `whatsapp-gateway`: app opcional self-hosted, com portas para engine
  WhatsApp e core bridge.

Operacoes sensiveis usam dry-run + token de confirmacao. A remocao fisica nao
faz parte do core: notas sao movidas para `Archive/_Trash`, com auditoria e
snapshot opcional antes da mutacao.

O WhatsApp fica fora do core. O gateway aplica allowlist, rate limit, sessao
local e roteamento por intencao; Baileys deve permanecer isolado em
infraestrutura atras de `WhatsAppEnginePort`.
