# whatsapp-gateway

Gateway opcional para WhatsApp self-hosted. A regra de negocio fica fora deste
app; o gateway normaliza mensagens, aplica seguranca minima e chama portas do
core.

## Estado atual

- Estrutura TypeScript separada.
- Portas de dominio para engine WhatsApp e core bridge.
- Parser deterministico para comandos minimos.
- Roteador com allowlist e rate limit por remetente.
- Store local de sessao em JSON.
- Adapter Baileys isolado atras de porta, sem acoplar o restante do app.
- API admin local para health, status, QR, restart e metricas.

Baileys ainda nao e dependencia obrigatoria do repositorio. A implementacao real
de conexao deve ser plugada atras de `WhatsAppEnginePort`.
