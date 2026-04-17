import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { NoopMessageRecordStore } from "../../application/message-record-store.js";
import type { ProcessedMessageRecord } from "../../application/message-record-store.js";
import type { WhatsAppEnginePort } from "../../domain/types.js";
import { createWhatsAppAdminServer } from "./admin-server.js";

const servers: ReturnType<typeof createWhatsAppAdminServer>[] = [];

afterEach(async () => {
  await Promise.all(
    servers.map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.close((error) =>
            error === undefined ? resolve() : reject(error),
          );
        }),
    ),
  );
  servers.length = 0;
});

describe("whatsapp admin server", () => {
  it("serves health, session status, QR and metrics", async () => {
    const baseUrl = await startTestServer(engineStub());

    const health = await getJson(`${baseUrl}/health`);
    const status = await getJson(`${baseUrl}/session/status`);
    const qr = await getJson(`${baseUrl}/session/qr`);
    const metrics = await getJson(`${baseUrl}/metrics`);

    expect(health.result.status).toBe("ok");
    expect(status.result.status).toBe("connected");
    expect(qr.result.qrCode).toBe("qr-code");
    expect(qr.result.qrDataUrl).toContain("data:image/png;base64,");
    expect(metrics.result.totalRequests).toBe(4);
  });

  it("serves recent messages from the configured store", async () => {
    const baseUrl = await startTestServer(engineStub(), {
      messageStore: new InMemoryMessageStore([
        {
          id: "msg-1",
          sender: "5511999999999",
          receivedAt: "2026-04-16T00:00:00.000Z",
          processedAt: "2026-04-16T00:00:01.000Z",
          textPreview: "hello",
          commandKind: "free-text",
          status: "processed",
          responseText: "captured",
        },
      ]),
    });

    const response = await getJson(`${baseUrl}/messages/recent?limit=1`);

    expect(response.result[0].id).toBe("msg-1");
  });

  it("sends administrative test messages through the engine", async () => {
    const sent: unknown[] = [];
    const baseUrl = await startTestServer({
      ...engineStub(),
      async sendText(input) {
        sent.push(input);
        return { sent: true, id: "sent-1" };
      },
    });

    const response = await postJson(`${baseUrl}/messages/send`, {
      recipient: "5511999999999",
      text: "teste",
    });

    expect(response.result.id).toBe("sent-1");
    expect(sent).toEqual([
      {
        recipient: "5511999999999",
        text: "teste",
      },
    ]);
  });
});

async function startTestServer(
  engine: WhatsAppEnginePort,
  options: {
    messageStore?: InMemoryMessageStore;
  } = {},
): Promise<string> {
  const server = createWhatsAppAdminServer({
    engine,
    ...(options.messageStore !== undefined
      ? { messageStore: options.messageStore }
      : {}),
  });
  servers.push(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

async function getJson(url: string): Promise<any> {
  const response = await fetch(url);
  return response.json();
}

async function postJson(url: string, body: unknown): Promise<any> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return response.json();
}

function engineStub(): WhatsAppEnginePort {
  return {
    async start() {},
    async stop() {},
    async restart() {},
    async getSessionStatus() {
      return "connected";
    },
    async getQrCode() {
      return "qr-code";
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
  private readonly records: ProcessedMessageRecord[];

  constructor(records: ProcessedMessageRecord[]) {
    super();
    this.records = records;
  }

  override async recent(limit = 20): Promise<ProcessedMessageRecord[]> {
    return this.records.slice(0, limit);
  }
}
