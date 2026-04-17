import { describe, expect, it } from "vitest";
import type {
  CoreBridgePort,
  IncomingMessage,
  WhatsAppEnginePort,
} from "../domain/types.js";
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
