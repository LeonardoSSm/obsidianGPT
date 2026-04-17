import type {
  OutboundTransportMessage,
  TransportMessage,
  TransportProvider,
} from "./types.js";

export interface WhatsAppCloudTransportOptions {
  verifyToken?: string;
  sendMessage?: (message: OutboundTransportMessage) => Promise<void>;
  clock?: () => Date;
}

export class WhatsAppCloudTransportProvider implements TransportProvider {
  private readonly verifyToken: string | undefined;
  private readonly sendMessageOverride:
    | ((message: OutboundTransportMessage) => Promise<void>)
    | undefined;
  private readonly clock: () => Date;

  constructor(options: WhatsAppCloudTransportOptions = {}) {
    this.verifyToken = options.verifyToken;
    this.sendMessageOverride = options.sendMessage;
    this.clock = options.clock ?? (() => new Date());
  }

  async verifyInbound(request: unknown): Promise<boolean> {
    if (this.verifyToken === undefined) {
      return true;
    }

    if (!isRecord(request)) {
      return false;
    }

    const query = request["query"];
    if (!isRecord(query)) {
      return false;
    }

    return query["hub.verify_token"] === this.verifyToken;
  }

  async parseInboundMessage(request: unknown): Promise<TransportMessage[]> {
    const body =
      isRecord(request) && isRecord(request["body"])
        ? request["body"]
        : request;
    const messages: TransportMessage[] = [];

    if (!isRecord(body) || !Array.isArray(body["entry"])) {
      return messages;
    }

    for (const entry of body["entry"]) {
      if (!isRecord(entry) || !Array.isArray(entry["changes"])) {
        continue;
      }

      for (const change of entry["changes"]) {
        const value = isRecord(change) ? change["value"] : undefined;
        if (!isRecord(value) || !Array.isArray(value["messages"])) {
          continue;
        }

        for (const message of value["messages"]) {
          const parsed = parseWhatsAppMessage(message, this.clock);
          if (parsed !== undefined) {
            messages.push(parsed);
          }
        }
      }
    }

    return messages;
  }

  async sendMessage(output: OutboundTransportMessage): Promise<void> {
    if (this.sendMessageOverride === undefined) {
      throw new Error("WhatsApp sendMessage is not configured");
    }

    await this.sendMessageOverride(output);
  }
}

function parseWhatsAppMessage(
  value: unknown,
  clock: () => Date,
): TransportMessage | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const id = value["id"];
  const sender = value["from"];
  const textContainer = value["text"];
  const timestamp = value["timestamp"];
  const body = isRecord(textContainer) ? textContainer["body"] : undefined;

  if (typeof id !== "string" || typeof sender !== "string") {
    return undefined;
  }

  if (typeof body !== "string" || body.trim().length === 0) {
    return undefined;
  }

  return {
    id,
    sender,
    text: body,
    receivedAt:
      typeof timestamp === "string"
        ? new Date(Number(timestamp) * 1000).toISOString()
        : clock().toISOString(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
