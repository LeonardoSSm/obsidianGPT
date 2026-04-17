import type { WhatsAppEnginePort } from "../domain/types.js";
import type { WhatsAppMessageRouter } from "../application/message-router.js";

export interface BootstrapWhatsAppGatewayOptions {
  engine: WhatsAppEnginePort;
  router: WhatsAppMessageRouter;
}

export function bootstrapWhatsAppGateway(
  options: BootstrapWhatsAppGatewayOptions,
): void {
  options.engine.onMessage(async (message) => {
    const output = await options.router.handle(message);
    await options.engine.sendText({
      recipient: output.recipient,
      text: output.text,
    });
  });

  options.engine.onConnectionUpdate(async (event) => {
    console.info(
      JSON.stringify({
        event: "whatsapp.connection_update",
        status: event.status,
        reason: event.reason,
      }),
    );
  });
}
