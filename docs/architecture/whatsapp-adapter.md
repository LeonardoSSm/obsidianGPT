# WhatsApp Adapter Opcional

O adaptador WhatsApp nao faz parte do zero-cost core.

Quando for implementado, deve ficar em modulo proprio e obedecer ao contrato
`TransportProvider` de `apps/transport-gateway`.

## Regras obrigatorias

- validar assinatura do webhook;
- validar token de verificacao;
- aceitar apenas HTTPS em producao;
- mapear mensagens para `TransportMessage`;
- usar idempotencia por id de mensagem;
- nunca chamar filesystem diretamente;
- chamar application/API por intencoes controladas.

## Fluxo esperado

1. Receber webhook oficial.
2. Validar origem e assinatura.
3. Converter para `TransportMessage`.
4. Deduplicar por id.
5. Parsear comando.
6. Chamar application/API.
7. Enviar resposta estruturada pelo provider.
