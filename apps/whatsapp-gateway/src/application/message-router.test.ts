import { describe, expect, it } from "vitest";
import type {
  CoreBridgePort,
  IncomingMessage,
  WhatsAppEnginePort,
} from "../domain/types.js";
import {
  NoopMessageRecordStore,
  type ProcessedMessageRecord,
} from "./message-record-store.js";
import { WhatsAppMessageRouter } from "./message-router.js";
import { AllowlistAuthorizer, InMemorySenderRateLimiter } from "./security.js";

describe("WhatsAppMessageRouter", () => {
  it("blocks unauthorized senders in restricted mode", async () => {
    const router = createRouter({
      allowedSenders: ["allowed"],
    });

    const output = await router.handle(message({ sender: "blocked" }));

    expect(output.text).toContain("nao autorizado");
  });

  it("rate limits senders before executing commands", async () => {
    const router = createRouter({
      maxMessages: 1,
    });

    await router.handle(message({ text: "/ping" }));
    const output = await router.handle(message({ id: "msg-2", text: "/ping" }));

    expect(output.text).toContain("Limite de mensagens");
  });

  it("routes free text capture to the core bridge", async () => {
    const calls: unknown[] = [];
    const router = createRouter({
      core: {
        ...coreStub(),
        async captureText(input) {
          calls.push(input);
          return {
            ok: true,
            message: "capturado",
          };
        },
      },
    });

    const output = await router.handle(message({ text: "ideia solta" }));

    expect(output.text).toBe("capturado");
    expect(calls).toEqual([
      {
        content: "ideia solta",
        sender: "5511999999999",
        messageId: "msg-1",
      },
    ]);
  });

  it("deduplicates messages through the configured message store", async () => {
    const messageStore = new InMemoryMessageStore();
    const calls: unknown[] = [];
    const router = createRouter({
      messageStore,
      core: {
        ...coreStub(),
        async captureText(input) {
          calls.push(input);
          return {
            ok: true,
            message: "captured",
          };
        },
      },
    });

    await router.handle(message({ text: "ideia solta" }));
    const duplicate = await router.handle(message({ text: "ideia solta" }));

    expect(duplicate.text).toBe("Mensagem ja processada.");
    expect(calls).toHaveLength(1);
  });

  it("routes media metadata to the core bridge", async () => {
    const calls: unknown[] = [];
    const router = createRouter({
      core: {
        ...coreStub(),
        async captureMedia(input) {
          calls.push(input);
          return {
            ok: true,
            message: "media captured",
          };
        },
      },
    });

    const output = await router.handle(
      message({
        text: "recibo",
        media: {
          kind: "document",
          mimeType: "application/pdf",
          fileName: "invoice.pdf",
        },
      }),
    );

    expect(output.text).toBe("media captured");
    expect(calls).toEqual([
      {
        sender: "5511999999999",
        messageId: "msg-1",
        caption: "recibo",
        media: {
          kind: "document",
          mimeType: "application/pdf",
          fileName: "invoice.pdf",
        },
      },
    ]);
  });

  it("reads status through the engine port", async () => {
    const router = createRouter({
      engine: {
        ...engineStub(),
        async getSessionStatus() {
          return "connected";
        },
      },
    });

    const output = await router.handle(message({ text: "/status" }));

    expect(output.text).toBe("Status: connected");
  });
});

function createRouter(
  options: {
    allowedSenders?: string[];
    maxMessages?: number;
    core?: CoreBridgePort;
    engine?: WhatsAppEnginePort;
    messageStore?: InMemoryMessageStore;
  } = {},
) {
  return new WhatsAppMessageRouter({
    core: options.core ?? coreStub(),
    ...(options.engine !== undefined ? { engine: options.engine } : {}),
    authorizer: new AllowlistAuthorizer({
      restrictedMode: true,
      allowedSenders: options.allowedSenders ?? ["5511999999999"],
    }),
    rateLimiter: new InMemorySenderRateLimiter({
      maxMessages: options.maxMessages ?? 10,
      windowMs: 60_000,
      clock: () => 0,
    }),
    messageStore: options.messageStore ?? new NoopMessageRecordStore(),
    clock: () => new Date("2026-04-16T00:00:00.000Z"),
  });
}

function message(overrides: Partial<IncomingMessage> = {}): IncomingMessage {
  return {
    id: "msg-1",
    sender: "5511999999999",
    text: "/ping",
    receivedAt: "2026-04-16T00:00:00.000Z",
    ...overrides,
  };
}

function coreStub(): CoreBridgePort {
  return {
    async captureText() {
      return { ok: true, message: "captured" };
    },
    async captureMedia() {
      return { ok: true, message: "media captured" };
    },
    async searchNotes() {
      return { ok: true, message: "results" };
    },
    async summarize() {
      return { ok: true, message: "summary" };
    },
    async createNote() {
      return { ok: true, message: "created" };
    },
    async appendToNote() {
      return { ok: true, message: "appended" };
    },
  };
}

function engineStub(): WhatsAppEnginePort {
  return {
    async start() {},
    async stop() {},
    async restart() {},
    async getSessionStatus() {
      return "idle";
    },
    async getQrCode() {
      return null;
    },
    async sendText() {
      return { sent: true };
    },
    async sendMedia() {
      return { sent: true };
    },
    onMessage() {},
    onConnectionUpdate() {},
  };
}

class InMemoryMessageStore extends NoopMessageRecordStore {
  private readonly records = new Map<string, ProcessedMessageRecord>();

  override async has(id: string): Promise<boolean> {
    return this.records.has(id);
  }

  override async record(record: ProcessedMessageRecord): Promise<void> {
    this.records.set(record.id, record);
  }
}
