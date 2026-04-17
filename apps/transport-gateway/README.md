# transport-gateway

Adaptadores de mensageria futuros. WhatsApp deve ser opcional e desacoplado do
core.

## Estado atual

- Contrato `TransportProvider`.
- Parser de comandos explicitos.
- Executor que chama apenas casos de uso da camada `application`.
- Deduplicacao em memoria por id de mensagem.
- Fila persistente em arquivo JSON para mensagens pendentes.
- Processor que consome fila, executa comando e responde pelo provider.
- Adapter opcional `WhatsAppCloudTransportProvider`.

O core nao conhece WhatsApp diretamente. O adapter converte webhooks para
`TransportMessage` e usa o mesmo processor generico.

## Comandos suportados

- `/capture texto`
- `/append path="Daily/2026-04-16.md" heading="Tarefas" content="- item"`
- `/summarize path="Knowledge/MCP.md"`
