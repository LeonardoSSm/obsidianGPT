import type {
  ConnectionEvent,
  IncomingMessage,
  SendMediaInput,
  SendMessageResult,
  SendTextInput,
  SessionStatus,
  WhatsAppEnginePort,
} from "../../domain/types.js";
import { FileSessionStore } from "../persistence/file-session-store.js";

export interface BaileysDriverPort {
  start(): Promise<void>;
  stop(): Promise<void>;
  sendText(input: SendTextInput): Promise<SendMessageResult>;
  sendMedia(input: SendMediaInput): Promise<SendMessageResult>;
  onMessage(handler: (message: IncomingMessage) => Promise<void>): void;
  onConnectionUpdate(handler: (event: ConnectionEvent) => Promise<void>): void;
}

export interface BaileysEngineAdapterOptions {
  sessionStore: FileSessionStore;
  driver?: BaileysDriverPort;
  connectedStatuses?: SessionStatus[];
}

export class BaileysEngineAdapter implements WhatsAppEnginePort {
  private readonly sessionStore: FileSessionStore;
  private readonly driver: BaileysDriverPort | undefined;
  private readonly connectedStatuses: Set<SessionStatus>;
  private readonly messageHandlers: Array<
    (message: IncomingMessage) => Promise<void>
  > = [];
  private readonly connectionHandlers: Array<
    (event: ConnectionEvent) => Promise<void>
  > = [];
  private driverBound = false;

  constructor(options: BaileysEngineAdapterOptions) {
    this.sessionStore = options.sessionStore;
    this.driver = options.driver;
    this.connectedStatuses = new Set(
      options.connectedStatuses ?? ["connected"],
    );
  }

  async start(): Promise<void> {
    await this.sessionStore.set({ status: "starting" });
    const driver = this.requireDriver();
    this.bindDriver(driver);
    await driver.start();
  }

  async stop(): Promise<void> {
    if (this.driver !== undefined) {
      await this.driver.stop();
    }

    await this.sessionStore.set({ status: "disconnected" });
  }

  async restart(): Promise<void> {
    await this.stop();
    await this.start();
  }

  async getSessionStatus(): Promise<SessionStatus> {
    return (await this.sessionStore.get()).status;
  }

  async getQrCode(): Promise<string | null> {
    return (await this.sessionStore.get()).qrCode;
  }

  async sendText(input: SendTextInput): Promise<SendMessageResult> {
    await this.assertConnectedForSend();
    return this.requireDriver().sendText(input);
  }

  async sendMedia(input: SendMediaInput): Promise<SendMessageResult> {
    await this.assertConnectedForSend();
    return this.requireDriver().sendMedia(input);
  }

  onMessage(handler: (message: IncomingMessage) => Promise<void>): void {
    this.messageHandlers.push(handler);
  }

  onConnectionUpdate(handler: (event: ConnectionEvent) => Promise<void>): void {
    this.connectionHandlers.push(handler);
  }

  private bindDriver(driver: BaileysDriverPort): void {
    if (this.driverBound) {
      return;
    }

    this.driverBound = true;
    driver.onMessage(async (message) => {
      await Promise.all(
        this.messageHandlers.map((handler) => handler(message)),
      );
    });
    driver.onConnectionUpdate(async (event) => {
      await this.sessionStore.set({
        status: event.status,
        ...(event.status === "connected"
          ? { qrCode: null }
          : event.qrCode !== undefined
            ? { qrCode: event.qrCode }
            : {}),
        ...(event.reason !== undefined ? { lastError: event.reason } : {}),
      });
      await Promise.all(
        this.connectionHandlers.map((handler) => handler(event)),
      );
    });
  }

  private requireDriver(): BaileysDriverPort {
    if (this.driver === undefined) {
      throw new Error(
        "Baileys driver is not configured. Install and wire the Baileys runtime behind BaileysDriverPort.",
      );
    }

    return this.driver;
  }

  private async assertConnectedForSend(): Promise<void> {
    const status = await this.getSessionStatus();
    if (!this.connectedStatuses.has(status)) {
      throw new Error(
        `Cannot send WhatsApp message while session is ${status}`,
      );
    }
  }
}
