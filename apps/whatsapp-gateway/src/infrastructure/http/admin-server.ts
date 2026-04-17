import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { URL } from "node:url";
import QRCode from "qrcode";
import type { WhatsAppEnginePort } from "../../domain/types.js";
import type { MessageRecordStore } from "../../application/message-record-store.js";

export interface AdminServerOptions {
  engine: WhatsAppEnginePort;
  messageStore?: MessageRecordStore;
  host?: string;
  port?: number;
}

export function createWhatsAppAdminServer(options: AdminServerOptions) {
  const metrics = new WhatsAppGatewayMetrics();

  return http.createServer((request, response) => {
    void handleRequest(
      request,
      response,
      options.engine,
      options.messageStore,
      metrics,
    );
  });
}

export function startWhatsAppAdminServer(options: AdminServerOptions) {
  const server = createWhatsAppAdminServer(options);
  server.listen(options.port ?? 3088, options.host ?? "127.0.0.1");
  return server;
}

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  engine: WhatsAppEnginePort,
  messageStore: MessageRecordStore | undefined,
  metrics: WhatsAppGatewayMetrics,
): Promise<void> {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const routeKey = `${request.method ?? "GET"} ${url.pathname}`;
  metrics.record(routeKey);

  try {
    if (routeKey === "GET /health") {
      sendJson(response, 200, {
        success: true,
        result: {
          status: "ok",
        },
      });
      return;
    }

    if (routeKey === "GET /session/status") {
      sendJson(response, 200, {
        success: true,
        result: {
          status: await engine.getSessionStatus(),
        },
      });
      return;
    }

    if (routeKey === "GET /session/qr") {
      const qrCode = await engine.getQrCode();
      sendJson(response, 200, {
        success: true,
        result: {
          qrCode,
          qrDataUrl: qrCode === null ? null : await QRCode.toDataURL(qrCode),
        },
      });
      return;
    }

    if (routeKey === "POST /session/restart") {
      await engine.restart();
      sendJson(response, 200, {
        success: true,
        result: {
          status: await engine.getSessionStatus(),
        },
      });
      return;
    }

    if (routeKey === "GET /metrics") {
      sendJson(response, 200, {
        success: true,
        result: metrics.snapshot(),
      });
      return;
    }

    if (routeKey === "GET /messages/recent") {
      if (messageStore === undefined) {
        sendJson(response, 200, {
          success: true,
          result: [],
        });
        return;
      }

      sendJson(response, 200, {
        success: true,
        result: await messageStore.recent(
          optionalPositiveInteger(url, "limit"),
        ),
      });
      return;
    }

    if (routeKey === "POST /messages/send") {
      const body = await readJsonBody(request);
      const result = await engine.sendText({
        recipient: requiredString(body, "recipient"),
        text: requiredString(body, "text"),
      });
      sendJson(response, 200, {
        success: true,
        result,
      });
      return;
    }

    sendJson(response, 404, {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  } catch (error) {
    metrics.recordFailure(routeKey);
    sendJson(response, 500, {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

function sendJson(
  response: ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request: IncomingMessage): Promise<JsonRecord> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.byteLength;

    if (size > 64 * 1024) {
      throw new Error("Request body is too large");
    }

    chunks.push(buffer);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  const parsed = raw.length === 0 ? {} : JSON.parse(raw);
  if (!isRecord(parsed)) {
    throw new Error("Request body must be a JSON object");
  }

  return parsed;
}

type JsonRecord = Record<string, unknown>;

function requiredString(body: JsonRecord, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Field "${key}" must be a non-empty string`);
  }

  return value;
}

function optionalPositiveInteger(url: URL, key: string): number | undefined {
  const value = url.searchParams.get(key);
  if (value === null || value.trim().length === 0) {
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Query "${key}" must be a positive integer`);
  }

  return parsed;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

class WhatsAppGatewayMetrics {
  private totalRequests = 0;
  private failedRequests = 0;
  private readonly routes = new Map<string, number>();

  record(routeKey: string): void {
    this.totalRequests += 1;
    this.routes.set(routeKey, (this.routes.get(routeKey) ?? 0) + 1);
  }

  recordFailure(routeKey: string): void {
    this.failedRequests += 1;
  }

  snapshot() {
    return {
      totalRequests: this.totalRequests,
      failedRequests: this.failedRequests,
      routes: Object.fromEntries(this.routes),
    };
  }
}
