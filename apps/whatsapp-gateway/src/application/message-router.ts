import type {
  CoreBridgePort,
  IncomingMessage,
  OutgoingMessage,
  WhatsAppEnginePort,
} from "../domain/types.js";
import { parseWhatsAppCommand } from "./command-parser.js";
import type { MessageAuthorizer, SenderRateLimiter } from "./security.js";

export interface MessageRouterOptions {
  core: CoreBridgePort;
  engine?: WhatsAppEnginePort;
  authorizer: MessageAuthorizer;
  rateLimiter: SenderRateLimiter;
}

export class WhatsAppMessageRouter {
  private readonly core: CoreBridgePort;
  private readonly engine: WhatsAppEnginePort | undefined;
  private readonly authorizer: MessageAuthorizer;
  private readonly rateLimiter: SenderRateLimiter;

  constructor(options: MessageRouterOptions) {
    this.core = options.core;
    this.engine = options.engine;
    this.authorizer = options.authorizer;
    this.rateLimiter = options.rateLimiter;
  }

  async handle(message: IncomingMessage): Promise<OutgoingMessage> {
    if (!(await this.authorizer.authorize(message.sender))) {
      return reply(message.sender, "Remetente nao autorizado.");
    }

    if (!this.rateLimiter.consume(message.sender)) {
      return reply(
        message.sender,
        "Limite de mensagens atingido. Tente novamente em instantes.",
      );
    }

    const command = parseWhatsAppCommand(message);

    switch (command.kind) {
      case "ping":
        return reply(message.sender, "pong");

      case "help":
        return reply(
          message.sender,
          [
            "Comandos:",
            "/ping",
            "/status",
            "/capturar <texto>",
            "/buscar <termo>",
            "/resumir <nota>",
            "/criar-nota <titulo>",
            "/append <nota> | <conteudo>",
          ].join("\n"),
        );

      case "status": {
        const status = this.engine
          ? await this.engine.getSessionStatus()
          : "disconnected";
        return reply(message.sender, `Status: ${status}`);
      }

      case "capture":
      case "free-text": {
        const result = await this.core.captureText({
          content: command.content,
          sender: message.sender,
          messageId: message.id,
        });
        return reply(message.sender, result.message);
      }

      case "search": {
        const result = await this.core.searchNotes({
          query: command.query,
          sender: message.sender,
        });
        return reply(message.sender, result.message);
      }

      case "summarize": {
        const result = await this.core.summarize({
          path: command.path,
          sender: message.sender,
        });
        return reply(message.sender, result.message);
      }

      case "create-note": {
        const result = await this.core.createNote({
          title: command.title,
          sender: message.sender,
        });
        return reply(message.sender, result.message);
      }

      case "append": {
        const result = await this.core.appendToNote({
          path: command.path,
          content: command.content,
          sender: message.sender,
        });
        return reply(message.sender, result.message);
      }

      case "unknown":
        return reply(message.sender, command.reason);
    }
  }
}

function reply(recipient: string, text: string): OutgoingMessage {
  return {
    recipient,
    text,
  };
}
