import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { URL } from "node:url";
import type { WhatsAppEnginePort } from "../../domain/types.js";

export interface AdminServerOptions {
  engine: WhatsAppEnginePort;
  port?: number;
}

export function createWhatsAppAdminServer(options: AdminServerOptions) {
  const metrics = new WhatsAppGatewayMetrics();

  return http.createServer((request, response) => {
    void handleRequest(request, response, options.engine, metrics);
  });
}

export function startWhatsAppAdminServer(options: AdminServerOptions) {
  const server = createWhatsAppAdminServer(options);
  server.listen(options.port ?? 3088, "127.0.0.1");
  return server;
}

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  engine: WhatsAppEnginePort,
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
      sendJson(response, 200, {
        success: true,
        result: {
          qrCode: await engine.getQrCode(),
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
