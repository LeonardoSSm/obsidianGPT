# whatsapp-gateway

Gateway opcional para WhatsApp self-hosted. A regra de negocio fica fora deste
app; o gateway normaliza mensagens, aplica seguranca minima e chama portas do
core.

## Estado atual

- Estrutura TypeScript separada.
- Portas de dominio para engine WhatsApp e core bridge.
- Parser deterministico para comandos minimos.
- Roteador com allowlist, rate limit por remetente, deduplicacao persistente e
  logs estruturados.
- Store local de sessao em JSON.
- Store local de metadados de mensagens recentes em JSON.
- Adapter Baileys isolado atras de porta, sem acoplar o restante do app.
- API admin local para health, status, QR, restart, metricas, mensagens
  recentes e envio de teste.
- Guarda de sessao que bloqueia envio quando a engine nao esta `connected`.
- Midia recebida e encaminhada ao core como metadado seguro, sem escrever no
  vault diretamente.

Baileys ainda nao e dependencia obrigatoria do repositorio. A implementacao real
de conexao deve ser plugada atras de `WhatsAppEnginePort`.

## API admin local

- `GET /health`
- `GET /session/status`
- `GET /session/qr`
- `POST /session/restart`
- `GET /messages/recent?limit=20`
- `POST /messages/send`
- `GET /metrics`

`POST /messages/send` aceita:

```json
{
  "recipient": "5511999999999",
  "text": "mensagem de teste"
}
```

## Proximos lotes

1. Plugar o driver Baileys real atras de `BaileysDriverPort`.
2. Adicionar retry persistente para mensagens que falharem no envio.
3. Implementar download seguro de midia para storage temporario protegido.
4. Adicionar confirmacao explicita para comandos sensiveis da fase 2.
