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
- Driver Baileys real opcional, habilitado por `WHATSAPP_BAILEYS_ENABLED=true`.
- API admin local para health, status, QR, restart, metricas, mensagens
  recentes e envio de teste.
- Guarda de sessao que bloqueia envio quando a engine nao esta `connected`.
- Midia recebida e encaminhada ao core como metadado seguro, sem escrever no
  vault diretamente.

Baileys fica isolado atras de `WhatsAppEnginePort` e `BaileysDriverPort`.

## Rodar com WhatsApp real

```powershell
$env:VAULT_ROOT = "examples/sample-vault"
$env:WHATSAPP_BAILEYS_ENABLED = "true"
$env:WHATSAPP_BAILEYS_VERSION = "2.3000.1031992593"
$env:WHATSAPP_ALLOWED_SENDERS = "5511999999999"
npm.cmd run build
node apps/whatsapp-gateway/dist/main.js
```

Abra o QR:

```text
http://127.0.0.1:3088/session/qr
```

A resposta inclui:

- `qrCode`: string bruta do QR;
- `qrDataUrl`: imagem base64 escaneavel.

No WhatsApp, use **Aparelhos conectados** e escaneie o QR. Depois disso,
mensagens enviadas pelo numero autorizado sao roteadas para o core.

## Docker com WhatsApp real

```powershell
$env:OBSIDIAN_VAULT_PATH = "C:/Users/seu-usuario/Documents/MeuVault"
$env:WHATSAPP_BAILEYS_ENABLED = "true"
$env:WHATSAPP_BAILEYS_VERSION = "2.3000.1031992593"
$env:WHATSAPP_ALLOWED_SENDERS = "5511999999999"
docker compose up --build
```

O auth state do Baileys fica em `/data/baileys-auth`, dentro do volume
`whatsapp-data`.

Se o log mostrar `reason":"405"` antes de gerar QR, ajuste
`WHATSAPP_BAILEYS_VERSION` para uma versao Web mais recente e suba o servico
novamente. Esse erro normalmente indica que o WhatsApp recusou a versao Web
embutida no Baileys.

## Risco conhecido

O pacote Baileys atual traz uma vulnerabilidade critica transitiva reportada
pelo `npm audit` em `libsignal`/`protobufjs`. O gateway manteve essa dependencia
isolada no app WhatsApp, mas o alerta permanece ate haver correcao upstream.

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
