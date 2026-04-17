# Módulo WhatsApp — Especificação Técnica Separada

## 1. Objetivo do módulo

Este documento especifica **apenas o módulo WhatsApp** do projeto de ponte entre:

- Vault local do Obsidian
- Camada de API local
- ChatGPT / MCP / Actions
- Canal de entrada por mensagens

O objetivo deste módulo é permitir que mensagens recebidas no WhatsApp sejam tratadas como **comandos e conteúdos de captura**, disparando ações seguras sobre o sistema principal, especialmente sobre o vault em Markdown.

Este módulo **não deve conter regra de negócio central do produto**. Ele deve ser apenas um **adaptador de canal**.

---

## 2. Premissas do projeto

### 2.1 Premissas obrigatórias

- O módulo deve ser **self-hosted**.
- O desenvolvimento deve ser **autoral**, com código próprio do projeto.
- Não deve depender de SaaS pago.
- Deve funcionar localmente e em servidor Linux.
- Deve ser desacoplado do restante do sistema.
- Deve ser possível desativar o módulo sem quebrar o restante do projeto.

### 2.2 Premissas técnicas

- Linguagem principal: **TypeScript**
- Runtime: **Node.js LTS**
- Engine de comunicação com WhatsApp: **Baileys**
- Exposição externa: **API REST local** e/ou eventos internos
- Persistência de sessão: arquivo local e/ou banco local simples

---

## 3. Decisão arquitetural

### 3.1 Solução escolhida

A engine selecionada para a primeira versão é o **Baileys**.

### 3.2 Motivo da escolha

O módulo WhatsApp precisa se encaixar no mesmo ecossistema TypeScript do restante do projeto. Isso reduz:

- atrito entre módulos
- custo de manutenção
- complexidade de build
- complexidade de debugging
- custo mental de evolução futura

Além disso, a solução baseada em browser automation foi descartada como base principal.

### 3.3 Soluções descartadas como base principal

#### `whatsapp-web.js`

Descartado como engine principal porque:

- depende de automação de navegador
- é mais pesado operacionalmente
- é mais frágil a mudanças do WhatsApp Web
- adiciona dependência forte em browser/headless runtime

Pode servir apenas como referência de estudo.

#### `whatsmeow`

Não será usado na primeira versão porque:

- adiciona outra linguagem ao projeto
- aumenta a complexidade cedo demais
- não gera ganho proporcional na fase inicial

Pode ser mantido como **plano de contingência futuro**.

---

## 4. Aviso importante de risco

Este módulo utilizará uma engine **não oficial** para interação com WhatsApp Web.

Isso implica riscos reais:

- quebra após mudanças no WhatsApp
- necessidade de manutenção corretiva
- risco operacional de bloqueio de sessão/conta
- diferenças de comportamento entre versões
- instabilidade em pairing/reconexão

### Diretriz obrigatória

O sistema deve ser implementado de forma que:

- a **regra de negócio nunca dependa diretamente da engine Baileys**
- a engine fique atrás de uma **porta/adaptador isolado**
- seja possível substituir Baileys futuramente sem reescrever o sistema inteiro

---

## 5. Responsabilidade do módulo

### 5.1 O que este módulo deve fazer

- iniciar sessão WhatsApp
- gerar QR code para autenticação
- reconectar automaticamente
- receber mensagens
- normalizar payloads de entrada
- identificar remetente e contexto
- interpretar comandos suportados
- encaminhar comandos ao núcleo do sistema
- enviar respostas de confirmação ou erro
- encaminhar mídia/arquivo recebido para pipeline de ingestão
- registrar logs e eventos

### 5.2 O que este módulo não deve fazer

- não deve manipular diretamente arquivos do vault
- não deve resumir conteúdo por conta própria
- não deve decidir destino final de notas por heurística solta
- não deve conter lógica de markdown complexa
- não deve conter lógica de IA principal
- não deve conhecer detalhes internos do plugin Obsidian

Essas responsabilidades pertencem ao **core do projeto**.

---

## 6. Papel do módulo dentro do sistema

Este módulo deve funcionar como uma **porta de entrada**.

### Fluxo macro

1. usuário envia mensagem no WhatsApp
2. módulo recebe evento
3. mensagem é validada
4. mensagem é normalizada
5. roteador decide o tipo de operação
6. módulo chama a API interna/core
7. core executa a ação real
8. módulo devolve resposta ao usuário

### Regra importante

O módulo WhatsApp nunca deve alterar estado crítico diretamente.

Sempre deve chamar:

- serviços internos
- comandos internos
- endpoints do core
- filas internas

---

## 7. Estrutura sugerida do módulo

```text
apps/
  whatsapp-gateway/
    src/
      app/
        bootstrap/
        config/
        health/
      domain/
        entities/
        value-objects/
        ports/
        services/
      application/
        commands/
        handlers/
        use-cases/
        dto/
      infrastructure/
        baileys/
          client/
          session/
          mapper/
          listeners/
          sender/
        persistence/
        http/
        queue/
        logging/
        security/
      interfaces/
        api/
        webhook/
        cli/
      shared/
        errors/
        utils/
        constants/
        types/
    tests/
      unit/
      integration/
      e2e/
    docs/
    package.json
    tsconfig.json
```

---

## 8. Arquitetura interna

### 8.1 Camadas

#### Domain

Contém contratos e conceitos do módulo.

Exemplos:

- `IncomingMessage`
- `OutgoingMessage`
- `MessageCommand`
- `SenderIdentity`
- `ConversationContext`
- `SessionStatus`

#### Application

Contém os casos de uso.

Exemplos:

- `ReceiveIncomingMessage`
- `ProcessCommandMessage`
- `ProcessFreeTextCapture`
- `StoreInboundMediaReference`
- `SendReply`
- `ReconnectSession`

#### Infrastructure

Contém a implementação concreta com Baileys.

Exemplos:

- `BaileysClientFactory`
- `BaileysEventListener`
- `BaileysSessionStore`
- `BaileysMessageSender`
- `BaileysMessageMapper`

#### Interfaces

Contém a borda externa.

Exemplos:

- endpoint local de health
- endpoint para gerar QR
- endpoint para status da sessão
- endpoint para restart controlado

---

## 9. Interfaces e contratos principais

### 9.1 Porta da engine WhatsApp

```ts
export interface WhatsAppEnginePort {
  start(): Promise<void>;
  stop(): Promise<void>;
  restart(): Promise<void>;
  getSessionStatus(): Promise<SessionStatus>;
  getQrCode(): Promise<string | null>;
  sendText(input: SendTextInput): Promise<SendMessageResult>;
  sendMedia(input: SendMediaInput): Promise<SendMessageResult>;
  onMessage(handler: (message: IncomingMessage) => Promise<void>): void;
  onConnectionUpdate(handler: (event: ConnectionEvent) => Promise<void>): void;
}
```

### 9.2 Porta do core do sistema

```ts
export interface CoreBridgePort {
  executeCommand(input: CoreCommandInput): Promise<CoreCommandResult>;
  captureText(input: CaptureTextInput): Promise<CaptureResult>;
  captureMedia(input: CaptureMediaInput): Promise<CaptureResult>;
  searchNotes(input: SearchNotesInput): Promise<SearchNotesResult>;
  summarize(input: SummarizeInput): Promise<SummarizeResult>;
}
```

### 9.3 Parser de comandos

```ts
export interface CommandParserPort {
  parse(message: IncomingMessage): Promise<ParsedCommand | ParsedFreeText>;
}
```

---

## 10. Modelo de operação

### 10.1 Modos suportados

#### Modo comando

O usuário envia algo com formato definido.

Exemplos:

- `/capturar`
- `/resumir nota xyz`
- `/buscar spring boot`
- `/criar nota projeto abc`
- `/linkar nota-a nota-b`

#### Modo texto livre

O usuário envia texto livre que será tratado como captura.

Exemplo:

- ideia solta
- aprendizado
- anotação rápida
- lista de tarefas
- observação diária

#### Modo mídia

O usuário envia:

- imagem
- PDF
- áudio
- documento

Nesse caso o módulo deve:

- salvar metadados
- armazenar referência local segura
- entregar para pipeline de ingestão

---

## 11. Comandos mínimos da primeira versão

A primeira versão deve ter escopo reduzido.

### 11.1 Comandos obrigatórios

- `/ping`
- `/help`
- `/status`
- `/capturar <texto>`
- `/buscar <termo>`
- `/resumir <nota>`
- `/criar-nota <titulo>`
- `/append <nota> | <conteudo>`

### 11.2 Comandos opcionais para fase 2

- `/mover <origem> <destino>`
- `/linkar <nota-a> <nota-b>`
- `/checklist <titulo> | <itens>`
- `/daily`
- `/inbox`

### 11.3 Regras de parsing

- parser deve ser determinístico
- erros de parsing devem retornar mensagem clara
- parser não deve executar nada diretamente
- parser deve aceitar aliases documentados
- parser deve ser testado com casos ambíguos

---

## 12. Estados da sessão

O módulo deve tratar explicitamente os estados:

- `idle`
- `starting`
- `qr_pending`
- `authenticated`
- `connected`
- `reconnecting`
- `disconnected`
- `failed`

### Regras obrigatórias

- nenhuma operação de envio deve ocorrer fora do estado adequado
- mudanças de estado devem ser logadas
- número máximo de tentativas de reconexão deve ser configurável
- falhas críticas devem disparar evento interno

---

## 13. Persistência local

### 13.1 O que persistir

- sessão autenticada
- metadados de mensagens recebidas
- deduplicação por message id
- estado de conexão
- fila de retry
- logs técnicos
- auditoria mínima

### 13.2 O que não persistir sem necessidade

- payload bruto completo sem filtro
- mídia em locais inseguros
- credenciais sem proteção
- conteúdo redundante em múltiplos arquivos

### 13.3 Abstração

A persistência deve ficar atrás de interfaces.

Possibilidades:

- arquivo local JSON
- SQLite
- PostgreSQL futuro

### Recomendação inicial

Usar **SQLite** ou arquivo local estruturado para a primeira versão.

---

## 14. Segurança

Este módulo precisa de camadas mínimas de segurança mesmo sendo pessoal/local.

### 14.1 Regras obrigatórias

- permitir apenas números autorizados em modo restrito
- validar remetente antes de executar comandos sensíveis
- limitar taxa de processamento por remetente
- deduplicar mensagens por identificador
- sanitizar strings recebidas
- registrar auditoria das ações executadas
- impedir comandos destrutivos sem confirmação explícita
- criptografar store de sessão quando possível
- proteger diretórios locais de mídia e sessão

### 14.2 Comandos sensíveis

Devem exigir confirmação ou modo admin:

- apagar conteúdo
- mover notas em massa
- sobrescrever arquivo
- reiniciar sessão
- limpar fila
- resetar store

### 14.3 Segurança de execução

- nunca executar shell com texto vindo do usuário
- nunca montar caminhos de arquivo sem normalização
- nunca confiar em nome de arquivo vindo do WhatsApp
- nunca permitir path traversal
- nunca deixar payload virar markdown final sem sanitização e pipeline próprio

### 14.4 Rate limiting

Implementar no mínimo:

- limite por remetente
- limite por janela de tempo
- limite por tipo de comando
- cooldown para comandos administrativos

---

## 15. Observabilidade

### 15.1 Logs obrigatórios

- start do serviço
- mudança de estado da sessão
- mensagem recebida
- comando parseado
- comando rejeitado
- comando executado
- erro de envio
- erro de reconexão
- tentativa de acesso não autorizado

### 15.2 Métricas desejáveis

- mensagens recebidas por período
- comandos executados por tipo
- erros por tipo
- tentativas de reconexão
- latência média por operação
- fila pendente

### 15.3 Health checks

Endpoints mínimos:

- `GET /health`
- `GET /session/status`
- `GET /session/qr`
- `POST /session/restart`

---

## 16. API local do módulo

O módulo pode expor uma API local mínima para controle administrativo.

### 16.1 Endpoints sugeridos

#### `GET /health`

Retorna saúde geral.

#### `GET /session/status`

Retorna estado atual.

#### `GET /session/qr`

Retorna QR atual quando houver.

#### `POST /session/restart`

Reinicia a engine.

#### `GET /messages/recent`

Retorna últimas mensagens processadas.

#### `POST /messages/send`

Envia mensagem de teste para número autorizado.

#### `GET /metrics`

Retorna métricas expostas.

---

## 17. Integração com o core do projeto

Este módulo deve chamar o core por contrato, nunca por acoplamento informal.

### 17.1 Operações esperadas no core

- capturar texto em inbox
- resumir nota
- buscar notas
- criar nota
- adicionar conteúdo em nota
- registrar mídia recebida
- consultar contexto de destino

### 17.2 Regras

- o módulo WhatsApp não decide formato final do markdown
- o módulo WhatsApp não decide política final de linkagem
- o módulo WhatsApp não decide localização final do vault
- o módulo apenas transporta intenção e conteúdo

---

## 18. Fluxos principais

### 18.1 Fluxo: captura simples

1. usuário envia texto livre
2. módulo recebe evento
3. valida remetente
4. normaliza conteúdo
5. chama `captureText()` no core
6. core processa e salva
7. módulo responde com confirmação

### 18.2 Fluxo: comando de resumo

1. usuário envia `/resumir nota-x`
2. parser identifica comando
3. módulo chama `summarize()` no core
4. core gera resultado
5. módulo responde com resumo curto ou confirmação do local salvo

### 18.3 Fluxo: envio de mídia

1. usuário envia arquivo
2. módulo baixa a mídia com segurança
3. gera nome interno seguro
4. salva metadados
5. chama `captureMedia()` no core
6. responde com confirmação

### 18.4 Fluxo: falha de autorização

1. mensagem recebida
2. remetente não autorizado
3. evento logado
4. comando rejeitado
5. resposta opcional curta de não autorização

---

## 19. Estratégia de implementação

### Fase 1 — Base do módulo

Entregar:

- bootstrap do serviço
- config
- logging
- engine Baileys encapsulada
- sessão com QR
- health endpoint
- recebimento básico de mensagens

### Fase 2 — Parser e roteamento

Entregar:

- parser de comandos
- normalizador de mensagens
- roteador para core
- resposta simples ao usuário
- deduplicação básica

### Fase 3 — Segurança e resiliência

Entregar:

- allowlist
- rate limit
- retry controlado
- logs de auditoria
- proteção de arquivos de sessão
- política de confirmação para comandos sensíveis

### Fase 4 — Mídia e anexos

Entregar:

- download seguro de mídia
- armazenamento temporário
- metadados
- integração com pipeline do core

### Fase 5 — Observabilidade e admin

Entregar:

- métricas
- status detalhado
- endpoints administrativos
- restart controlado
- documentação operacional

---

## 20. Critérios de aceitação

### 20.1 Sessão

- deve iniciar corretamente
- deve exibir QR quando necessário
- deve reconectar após falha temporária
- deve reportar estado atual com precisão

### 20.2 Mensagens

- deve receber mensagem textual
- deve distinguir texto livre de comando
- deve responder a `/ping`
- deve encaminhar captura ao core

### 20.3 Segurança

- deve bloquear remetente não autorizado em modo restrito
- deve rejeitar comando malformado
- deve prevenir duplicação por reprocessamento
- deve impedir ações sensíveis sem confirmação

### 20.4 Robustez

- deve sobreviver a restart do processo
- deve restaurar sessão persistida
- deve logar falhas relevantes
- deve suportar fila de retry básica

---

## 21. Estratégia de testes

### 21.1 Testes unitários

Cobrir:

- parser de comandos
- validadores
- normalizadores
- controle de autorização
- roteamento
- deduplicação

### 21.2 Testes de integração

Cobrir:

- engine + session store
- engine + listeners
- módulo + core bridge
- fluxo de mensagem recebida
- fluxo de resposta enviada

### 21.3 Testes e2e controlados

Cobrir:

- autenticação por QR
- recebimento real de mensagem
- resposta real a número autorizado
- captura real de texto

### 21.4 Regras de teste

- mocks devem ser usados para contratos do core
- Baileys deve ficar isolado em adapters para facilitar testes
- não misturar teste unitário com comportamento real de rede

---

## 22. Regras para o Codex

### 22.1 O que o Codex deve fazer

- implementar o módulo de forma modular
- isolar Baileys em infraestrutura
- criar contratos claros
- escrever testes
- evitar acoplamento com o vault
- documentar decisões importantes no código
- priorizar clareza sobre “mágica”

### 22.2 O que o Codex não deve fazer

- não deve escrever diretamente em arquivos do Obsidian a partir do gateway
- não deve espalhar uso do Baileys fora da infraestrutura
- não deve usar shell scripts frágeis como mecanismo principal
- não deve acoplar parser com envio de mensagem
- não deve misturar endpoint administrativo com lógica de negócio

---

## 23. Backlog inicial do módulo

### Lote 1 — Fundação

- criar app `whatsapp-gateway`
- configurar TypeScript, lint, test, env
- criar estrutura por camadas
- criar logger
- criar config module

### Lote 2 — Engine

- criar `WhatsAppEnginePort`
- implementar adapter Baileys
- implementar session store
- implementar status da conexão
- implementar QR retrieval

### Lote 3 — Entrada de mensagens

- criar listeners
- mapear payload recebido
- normalizar mensagem
- adicionar deduplicação
- persistir metadados mínimos

### Lote 4 — Parser e roteador

- implementar parser de comandos
- criar DTOs
- criar roteador para o core
- criar tratamento de erros
- criar respostas padrão

### Lote 5 — Segurança

- allowlist
- admin mode
- rate limit
- confirmação para comandos sensíveis
- sanitização de entrada

### Lote 6 — Observabilidade

- health
- metrics
- logs estruturados
- session endpoints
- admin endpoints

### Lote 7 — Mídia

- download seguro
- storage temporário
- metadados
- integração com core bridge

---

## 24. Resultado final esperado

Ao final deste módulo, o sistema deve ser capaz de:

- conectar uma conta WhatsApp por QR
- manter sessão persistida
- receber mensagens reais
- interpretar comandos básicos
- encaminhar texto e mídia ao core do projeto
- responder ao usuário com segurança
- operar de forma desacoplada
- manter logs, controle de acesso e rastreabilidade

---

## 25. Resultado que não deve ser prometido nesta fase

Este módulo **não deve prometer**:

- estabilidade absoluta contra mudanças do WhatsApp
- operação enterprise-grade
- multiusuário complexo na primeira versão
- automação irrestrita
- gerenciamento completo do vault sozinho

Ele é um **adaptador controlado**, não o produto inteiro.

---

## 26. Plano de contingência futuro

Caso a engine Baileys se torne inviável, a arquitetura deve permitir:

- troca da implementação da porta `WhatsAppEnginePort`
- migração para `whatsmeow`
- desativação completa do canal WhatsApp
- substituição por outro canal de entrada

Sem reescrever:

- parser
- casos de uso
- integração com o core
- políticas de segurança
- contratos principais

---

## 27. Conclusão técnica

A escolha correta para este projeto é:

- **Baileys como engine inicial**
- **arquitetura por portas e adaptadores**
- **gateway desacoplado do core**
- **segurança mínima desde a v1**
- **evolução incremental por fases**

O módulo WhatsApp deve nascer pequeno, robusto e substituível.

Qualquer tentativa de torná-lo o centro do sistema logo no início é um erro arquitetural.
