import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  type WASocket,
} from "baileys";
import type {
  ConnectionEvent,
  InboundMediaReference,
  IncomingMessage,
  SendMediaInput,
  SendMessageResult,
  SendTextInput,
} from "../../domain/types.js";
import type { BaileysDriverPort } from "./baileys-engine-adapter.js";

export interface RealBaileysDriverOptions {
  authDir: string;
  reconnect?: boolean;
  version?: [number, number, number];
}

type MessageHandler = (message: IncomingMessage) => Promise<void>;
type ConnectionHandler = (event: ConnectionEvent) => Promise<void>;

export class RealBaileysDriver implements BaileysDriverPort {
  private readonly authDir: string;
  private readonly reconnect: boolean;
  private readonly version: [number, number, number] | undefined;
  private socket: WASocket | undefined;
  private started = false;
  private manualStop = false;
  private readonly messageHandlers: MessageHandler[] = [];
  private readonly connectionHandlers: ConnectionHandler[] = [];

  constructor(options: RealBaileysDriverOptions) {
    this.authDir = options.authDir;
    this.reconnect = options.reconnect ?? true;
    this.version = options.version;
  }

  async start(): Promise<void> {
    this.manualStop = false;
    if (this.started) {
      return;
    }

    this.started = true;
    await this.connect();
  }

  async stop(): Promise<void> {
    this.manualStop = true;
    this.started = false;
    if (this.socket !== undefined) {
      this.socket.end(new Error("WhatsApp gateway stopped"));
      this.socket = undefined;
    }
  }

  async sendText(input: SendTextInput): Promise<SendMessageResult> {
    const result = await this.requireSocket().sendMessage(
      toJid(input.recipient),
      {
        text: input.text,
      },
    );

    const sentId = result?.key.id;

    return {
      sent: true,
      ...(typeof sentId === "string" ? { id: sentId } : {}),
    };
  }

  async sendMedia(_input: SendMediaInput): Promise<SendMessageResult> {
    throw new Error("Real Baileys media sending is not implemented yet");
  }

  onMessage(handler: MessageHandler): void {
    this.messageHandlers.push(handler);
  }

  onConnectionUpdate(handler: ConnectionHandler): void {
    this.connectionHandlers.push(handler);
  }

  private async connect(): Promise<void> {
    const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
    const socket = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      ...(this.version !== undefined ? { version: this.version } : {}),
    });

    this.socket = socket;
    socket.ev.on("creds.update", saveCreds);
    socket.ev.on("connection.update", (update) => {
      void this.handleConnectionUpdate(update);
    });
    socket.ev.on("messages.upsert", (event) => {
      void this.handleMessages(event.messages);
    });
  }

  private async handleConnectionUpdate(update: {
    connection?: string;
    lastDisconnect?: {
      error?: unknown;
    };
    qr?: string;
  }): Promise<void> {
    if (update.qr !== undefined) {
      await this.emitConnection({
        status: "qr_pending",
        qrCode: update.qr,
      });
    }

    if (update.connection === "connecting") {
      await this.emitConnection({ status: "starting" });
      return;
    }

    if (update.connection === "open") {
      await this.emitConnection({ status: "connected" });
      return;
    }

    if (update.connection !== "close") {
      return;
    }

    this.started = false;
    const reason = disconnectReason(update.lastDisconnect?.error);
    const shouldReconnect =
      !this.manualStop &&
      this.reconnect &&
      reason !== DisconnectReason.loggedOut &&
      reason !== 405;

    await this.emitConnection({
      status: shouldReconnect
        ? "reconnecting"
        : reason === 405
          ? "failed"
          : "disconnected",
      reason: String(reason),
    });

    if (shouldReconnect) {
      await this.start();
    }
  }

  private async handleMessages(messages: unknown[]): Promise<void> {
    for (const rawMessage of messages) {
      const message = mapBaileysMessage(rawMessage);
      if (message === undefined) {
        continue;
      }

      await Promise.all(
        this.messageHandlers.map((handler) => handler(message)),
      );
    }
  }

  private async emitConnection(event: ConnectionEvent): Promise<void> {
    await Promise.all(this.connectionHandlers.map((handler) => handler(event)));
  }

  private requireSocket(): WASocket {
    if (this.socket === undefined) {
      throw new Error("WhatsApp socket is not connected");
    }

    return this.socket;
  }
}

function mapBaileysMessage(rawMessage: unknown): IncomingMessage | undefined {
  if (!isRecord(rawMessage)) {
    return undefined;
  }

  const key = rawMessage["key"];
  const message = rawMessage["message"];
  const timestamp = rawMessage["messageTimestamp"];
  if (!isRecord(key) || !isRecord(message) || key["fromMe"] === true) {
    return undefined;
  }

  const id = key["id"];
  const remoteJid = key["remoteJid"];
  const participant = key["participant"];
  if (typeof id !== "string" || typeof remoteJid !== "string") {
    return undefined;
  }

  const text = extractText(message);
  const media = extractMedia(message);
  if (text.length === 0 && media === undefined) {
    return undefined;
  }

  return {
    id,
    sender: normalizeJid(
      typeof participant === "string" ? participant : remoteJid,
    ),
    text,
    receivedAt: toIsoTimestamp(timestamp),
    ...(media !== undefined ? { media } : {}),
  };
}

function extractText(message: Record<string, unknown>): string {
  const conversation = message["conversation"];
  if (typeof conversation === "string") {
    return conversation.trim();
  }

  const extendedText = nestedString(message, "extendedTextMessage", "text");
  if (extendedText !== undefined) {
    return extendedText.trim();
  }

  return (
    nestedString(message, "imageMessage", "caption") ??
    nestedString(message, "videoMessage", "caption") ??
    nestedString(message, "documentMessage", "caption") ??
    ""
  ).trim();
}

function extractMedia(
  message: Record<string, unknown>,
): InboundMediaReference | undefined {
  if (isRecord(message["imageMessage"])) {
    return mediaReference("image", message["imageMessage"]);
  }

  if (isRecord(message["audioMessage"])) {
    return mediaReference("audio", message["audioMessage"]);
  }

  if (isRecord(message["documentMessage"])) {
    return mediaReference("document", message["documentMessage"]);
  }

  if (isRecord(message["videoMessage"])) {
    return mediaReference("video", message["videoMessage"]);
  }

  return undefined;
}

function mediaReference(
  kind: InboundMediaReference["kind"],
  payload: Record<string, unknown>,
): InboundMediaReference {
  return {
    kind,
    ...(typeof payload["mimetype"] === "string"
      ? { mimeType: payload["mimetype"] }
      : {}),
    ...(typeof payload["fileName"] === "string"
      ? { fileName: payload["fileName"] }
      : {}),
    ...(typeof payload["fileLength"] === "number"
      ? { sizeBytes: payload["fileLength"] }
      : {}),
  };
}

function nestedString(
  source: Record<string, unknown>,
  key: string,
  nestedKey: string,
): string | undefined {
  const value = source[key];
  return isRecord(value) && typeof value[nestedKey] === "string"
    ? value[nestedKey]
    : undefined;
}

function toJid(recipient: string): string {
  if (recipient.includes("@")) {
    return recipient;
  }

  return `${recipient.replace(/\D/gu, "")}@s.whatsapp.net`;
}

function normalizeJid(jid: string): string {
  return jid.split("@")[0] ?? jid;
}

function toIsoTimestamp(value: unknown): string {
  if (typeof value === "number") {
    return new Date(value * 1000).toISOString();
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return new Date(parsed * 1000).toISOString();
    }
  }

  return new Date().toISOString();
}

function disconnectReason(error: unknown): number | string {
  if (isRecord(error)) {
    const output = error["output"];
    if (isRecord(output) && typeof output["statusCode"] === "number") {
      return output["statusCode"];
    }
  }

  return "unknown";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
