# Docker

O projeto pode rodar em Docker sem mover o vault para dentro da imagem. O vault
deve ser montado como volume para continuar sendo a fonte da verdade.

## Servicos

- `vault-api`: API local em `http://127.0.0.1:3077`.
- `whatsapp-gateway`: API admin em `http://127.0.0.1:3088`.
- `mcp-server`: runtime stdio para hosts MCP, executado separadamente com
  `docker-compose.mcp.yml`.

O plugin do Obsidian continua fora do Docker, rodando dentro do Obsidian
desktop, apontando para `http://127.0.0.1:3077`.

## Subir API e WhatsApp gateway

```bash
docker compose up --build
```

Por padrao, o compose monta `./examples/sample-vault` como `/vault`.

Para usar um vault real:

```bash
OBSIDIAN_VAULT_PATH=/caminho/para/seu-vault docker compose up --build
```

No Windows PowerShell:

```powershell
$env:OBSIDIAN_VAULT_PATH="C:/Users/seu-usuario/Documents/MeuVault"
docker compose up --build
```

## Variaveis principais

- `OBSIDIAN_VAULT_PATH`: caminho do vault no host.
- `GIT_SNAPSHOT_ENABLED`: ativa snapshots Git no vault, default `false`.
- `WHATSAPP_ALLOWED_SENDERS`: lista separada por virgula.
- `WHATSAPP_RESTRICTED_MODE`: default `true`.
- `WHATSAPP_BAILEYS_ENABLED`: habilita conexao real via Baileys, default
  `false`.
- `WHATSAPP_BAILEYS_VERSION`: override opcional da versao Web usada pelo
  Baileys. Use `2.3000.1031992593` se o log mostrar `reason":"405"` antes do
  QR.

Dentro dos containers, os servicos usam `HOST=0.0.0.0`. Fora do Docker, o
default continua `127.0.0.1`.

## Persistencia

- O vault e persistido no caminho montado em `OBSIDIAN_VAULT_PATH`.
- Dados do `whatsapp-gateway` ficam no volume nomeado `whatsapp-data`.
- O container nao deve ser a unica copia do vault.

## MCP via stdio

O MCP nao e um servico HTTP comum. Para uso interativo via stdin/stdout:

```bash
docker compose -f docker-compose.mcp.yml run --rm mcp-server
```

O host MCP deve enviar mensagens JSON-RPC por stdin.

## Health checks manuais

```bash
curl http://127.0.0.1:3077/api/health
curl http://127.0.0.1:3088/health
```

## Observacoes

- Para testar WhatsApp real, defina `WHATSAPP_BAILEYS_ENABLED=true`, suba o
  compose com `WHATSAPP_BAILEYS_VERSION=2.3000.1031992593` e abra
  `http://127.0.0.1:3088/session/qr`. A resposta inclui `qrDataUrl`, que pode
  ser aberto no navegador e escaneado pelo WhatsApp em Aparelhos conectados.
- O pacote Baileys atual traz alerta critico transitivo no `npm audit` via
  `libsignal`/`protobufjs`. O app isola essa dependencia no gateway WhatsApp,
  mas o alerta permanece ate correcao upstream.
- Para `GIT_SNAPSHOT_ENABLED=true`, o vault montado precisa ser um repositorio
  Git valido e o container precisa conseguir escrever nele.
