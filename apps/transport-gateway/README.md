# transport-gateway

Adaptadores de mensageria futuros. WhatsApp deve ser opcional e desacoplado do
core.

## Estado atual

- Contrato `TransportProvider`.
- Parser de comandos explicitos.
- Executor que chama apenas casos de uso da camada `application`.
- Deduplicacao em memoria por id de mensagem.

O core nao conhece WhatsApp diretamente.
