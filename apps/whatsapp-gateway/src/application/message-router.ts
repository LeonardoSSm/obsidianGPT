import type {
  CoreBridgePort,
  IncomingMessage,
  OutgoingMessage,
  ParsedWhatsAppCommand,
  WhatsAppEnginePort,
} from "../domain/types.js";
import { parseWhatsAppCommand } from "./command-parser.js";
import {
  NoopMessageRecordStore,
  type MessageRecordStore,
  type MessageProcessingStatus,
} from "./message-record-store.js";
import type { MessageAuthorizer, SenderRateLimiter } from "./security.js";
import { NoopStructuredLogger, type StructuredLogger } from "./logger.js";

export interface MessageRouterOptions {
  core: CoreBridgePort;
  engine?: WhatsAppEnginePort;
  authorizer: MessageAuthorizer;
  rateLimiter: SenderRateLimiter;
  messageStore?: MessageRecordStore;
  logger?: StructuredLogger;
  clock?: () => Date;
}

export class WhatsAppMessageRouter {
  private readonly core: CoreBridgePort;
  private readonly engine: WhatsAppEnginePort | undefined;
  private readonly authorizer: MessageAuthorizer;
  private readonly rateLimiter: SenderRateLimiter;
  private readonly messageStore: MessageRecordStore;
  private readonly logger: StructuredLogger;
  private readonly clock: () => Date;

  constructor(options: MessageRouterOptions) {
    this.core = options.core;
    this.engine = options.engine;
    this.authorizer = options.authorizer;
    this.rateLimiter = options.rateLimiter;
    this.messageStore = options.messageStore ?? new NoopMessageRecordStore();
    this.logger = options.logger ?? new NoopStructuredLogger();
    this.clock = options.clock ?? (() => new Date());
  }

  async handle(message: IncomingMessage): Promise<OutgoingMessage> {
    this.logger.info("whatsapp.message_received", {
      id: message.id,
      sender: message.sender,
      hasMedia: message.media !== undefined,
    });

    if (await this.messageStore.has(message.id)) {
      this.logger.warn("whatsapp.message_duplicate", {
        id: message.id,
        sender: message.sender,
      });
      return reply(message.sender, "Mensagem ja processada.");
    }

    if (!(await this.authorizer.authorize(message.sender))) {
      const output = reply(message.sender, "Remetente nao autorizado.");
      await this.record(message, "unknown", "rejected", output.text);
      this.logger.warn("whatsapp.message_rejected", {
        id: message.id,
        sender: message.sender,
        reason: "unauthorized",
      });
      return output;
    }

    if (!this.rateLimiter.consume(message.sender)) {
      const output = reply(
        message.sender,
        "Limite de mensagens atingido. Tente novamente em instantes.",
      );
      await this.record(message, "unknown", "rejected", output.text);
      this.logger.warn("whatsapp.message_rejected", {
        id: message.id,
        sender: message.sender,
        reason: "rate_limited",
      });
      return output;
    }

    if (message.media !== undefined) {
      return this.handleMedia(message);
    }

    const command = parseWhatsAppCommand(message);
    this.logger.info("whatsapp.command_parsed", {
      id: message.id,
      sender: message.sender,
      commandKind: command.kind,
    });

    try {
      const output = await this.executeCommand(message, command);
      await this.record(message, command.kind, "processed", output.text);
      this.logger.info("whatsapp.command_executed", {
        id: message.id,
        sender: message.sender,
        commandKind: command.kind,
      });
      return output;
    } catch (error) {
      const messageText =
        error instanceof Error ? error.message : "Erro ao processar mensagem.";
      const output = reply(message.sender, messageText);
      await this.record(message, command.kind, "failed", output.text, error);
      this.logger.error("whatsapp.command_failed", {
        id: message.id,
        sender: message.sender,
        commandKind: command.kind,
        error: messageText,
      });
      return output;
    }
  }

  private async executeCommand(
    message: IncomingMessage,
    command: ParsedWhatsAppCommand,
  ): Promise<OutgoingMessage> {
    if (command.kind === "unknown") {
      this.logger.warn("whatsapp.command_rejected", {
        id: message.id,
        sender: message.sender,
        reason: command.reason,
      });
    }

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

  private async handleMedia(
    message: IncomingMessage,
  ): Promise<OutgoingMessage> {
    if (message.media === undefined) {
      return reply(message.sender, "Mensagem sem midia.");
    }

    try {
      const result = await this.core.captureMedia({
        sender: message.sender,
        messageId: message.id,
        ...(message.text.trim().length > 0 ? { caption: message.text } : {}),
        media: message.media,
      });
      const output = reply(message.sender, result.message);
      await this.record(message, "media", "processed", output.text);
      this.logger.info("whatsapp.media_recorded", {
        id: message.id,
        sender: message.sender,
        mediaKind: message.media.kind,
      });
      return output;
    } catch (error) {
      const output = reply(
        message.sender,
        error instanceof Error ? error.message : "Erro ao processar midia.",
      );
      await this.record(message, "media", "failed", output.text, error);
      this.logger.error("whatsapp.media_failed", {
        id: message.id,
        sender: message.sender,
        error: output.text,
      });
      return output;
    }
  }

  private async record(
    message: IncomingMessage,
    commandKind: ParsedWhatsAppCommand["kind"] | "media",
    status: MessageProcessingStatus,
    responseText: string,
    error?: unknown,
  ): Promise<void> {
    await this.messageStore.record({
      id: message.id,
      sender: message.sender,
      receivedAt: message.receivedAt,
      processedAt: this.clock().toISOString(),
      textPreview: message.text.slice(0, 200),
      commandKind,
      status,
      responseText,
      ...(error !== undefined
        ? { error: error instanceof Error ? error.message : String(error) }
        : {}),
      ...(message.media !== undefined ? { media: message.media } : {}),
    });
  }
}

function reply(recipient: string, text: string): OutgoingMessage {
  return {
    recipient,
    text,
  };
}
