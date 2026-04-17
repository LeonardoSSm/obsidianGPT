import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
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
    expect(metrics.result.totalRequests).toBe(4);
  });
});

async function startTestServer(engine: WhatsAppEnginePort): Promise<string> {
  const server = createWhatsAppAdminServer({ engine });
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
