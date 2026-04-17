# WhatsApp Adapter Opcional

O adaptador WhatsApp nao faz parte do zero-cost core. Ele existe como modulo
opcional dentro de `apps/transport-gateway`.

O `WhatsAppCloudTransportProvider` obedece ao contrato `TransportProvider`,
converte payloads de webhook para `TransportMessage` e delega resposta para uma
funcao de envio configurada pelo host.

Para o caminho self-hosted, `apps/whatsapp-gateway` define a porta
`WhatsAppEnginePort` e isola Baileys atras de `BaileysDriverPort`. A engine real
e habilitada com `WHATSAPP_BAILEYS_ENABLED=true`. Quando o WhatsApp rejeitar a
versao Web embutida no Baileys com `405`, o runtime aceita override por
`WHATSAPP_BAILEYS_VERSION`.

O gateway self-hosted tambem mantem metadados recentes de mensagens em store
local, deduplica por id, aplica allowlist/rate limit e bloqueia envio enquanto a
sessao nao estiver conectada. Midia recebida e encaminhada ao core como metadado
seguro; download e storage temporario ficam para o lote de midia.

## Regras obrigatorias

- validar assinatura do webhook;
- validar token de verificacao;
- aceitar apenas HTTPS em producao;
- mapear mensagens para `TransportMessage`;
- usar idempotencia por id de mensagem;
- nunca chamar filesystem diretamente;
- chamar application/API por intencoes controladas.
- bloquear envio fora do estado de sessao apropriado.

## Fluxo esperado

1. Receber webhook oficial.
2. Validar origem e assinatura.
3. Converter para `TransportMessage`.
4. Deduplicar por id.
5. Parsear comando.
6. Chamar application/API.
7. Enviar resposta estruturada pelo provider.

## Fora do core atual

- credenciais oficiais;
- assinatura criptografica do webhook;
- cliente HTTP real de envio;
- politicas de custo, opt-in e templates oficiais.

## Risco de dependencia

O Baileys atual depende de `libsignal` com `protobufjs` vulneravel segundo
`npm audit`. Essa dependencia deve permanecer isolada no app WhatsApp e ser
atualizada assim que houver correcao upstream.
