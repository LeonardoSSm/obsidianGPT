import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { URL } from "node:url";
import {
  readAuditEvents,
  type Snapshotter,
} from "@obsidian-vault-bridge/audit";
import { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { BridgeError } from "@obsidian-vault-bridge/domain";
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";
import type {
  NoteType,
  OperationSource,
} from "@obsidian-vault-bridge/shared-types";
import { openApiDocument } from "./openapi.js";

export interface VaultApiServerOptions {
  vaultRootPath: string;
  clock?: () => Date;
  snapshotter?: Snapshotter;
}

type JsonRecord = Record<string, unknown>;
type Handler = (
  request: IncomingMessage,
  response: ServerResponse,
  url: URL,
) => Promise<void>;

const MUTABLE_ROUTES = new Set([
  "POST /api/capture",
  "POST /api/notes/create",
  "POST /api/notes/create-from-template",
  "POST /api/daily/create",
  "POST /api/notes/append",
  "POST /api/notes/update-section",
  "POST /api/notes/link",
  "POST /api/notes/trash",
  "POST /api/notes/summarize",
  "POST /api/folders/create",
]);

const NOTE_TYPES = new Set<NoteType>([
  "note",
  "daily",
  "project",
  "summary",
  "capture",
  "reference",
  "index",
]);

const SOURCES = new Set<OperationSource>([
  "manual",
  "chatgpt",
  "plugin",
  "transport",
  "system",
]);

export function createVaultApiServer(options: VaultApiServerOptions) {
  const vault = new VaultFileSystem({
    rootPath: options.vaultRootPath,
    ...(options.clock !== undefined ? { clock: options.clock } : {}),
    ...(options.snapshotter !== undefined
      ? { snapshotter: options.snapshotter }
      : {}),
  });
  const service = new VaultApplicationService({
    vault,
    ...(options.clock !== undefined ? { clock: options.clock } : {}),
  });
  const rateLimiter = new FixedWindowRateLimiter({
    maxRequests: 60,
    windowMs: 60_000,
  });
  const metrics = new ApiMetrics();

  const routes = new Map<string, Handler>([
    [
      "GET /api/health",
      async (_request, response) => {
        sendJson(response, 200, {
          success: true,
          result: {
            status: "ok",
          },
        });
      },
    ],
    [
      "GET /api/config/public",
      async (_request, response) => {
        sendJson(response, 200, {
          success: true,
          result: {
            vaultRootConfigured: options.vaultRootPath.length > 0,
            capabilities: [
              "readNote",
              "captureInbox",
              "createNote",
              "createNoteFromTemplate",
              "appendToNote",
              "updateNoteSection",
              "linkNote",
              "moveNoteToTrash",
              "summarizeNote",
              "searchVault",
              "createFolder",
            ],
          },
        });
      },
    ],
    [
      "GET /api/openapi.json",
      async (_request, response) => {
        sendJson(response, 200, openApiDocument);
      },
    ],
    [
      "GET /api/notes/read",
      async (_request, response, url) => {
        const note = await service.readNote(requiredQuery(url, "path"));
        sendJson(response, 200, { success: true, result: note });
      },
    ],
    [
      "POST /api/capture",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.captureInbox({
          content: requiredString(body, "content"),
          source: optionalSource(body, "source") ?? "manual",
          ...optionalStringProp(body, "title"),
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "POST /api/notes/create",
      async (request, response) => {
        const body = await readJsonBody(request);
        const title = requiredString(body, "title");
        const path =
          optionalString(body, "path") ??
          `${requiredString(body, "folder")}/${normalizeNoteFilename(title)}.md`;
        const result = await service.createNote({
          path,
          title,
          source: optionalSource(body, "source") ?? "manual",
          ...optionalNoteTypeProp(body, "type"),
          ...optionalStringProp(body, "body"),
          ...optionalStringArrayProp(body, "tags"),
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "POST /api/notes/create-from-template",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.createNoteFromTemplate({
          folder: requiredString(body, "folder"),
          title: requiredString(body, "title"),
          source: optionalSource(body, "source") ?? "manual",
          template: requiredString(body, "template"),
          variables: optionalVariables(body, "variables"),
          ...optionalNoteTypeProp(body, "type"),
          ...optionalStringArrayProp(body, "tags"),
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "POST /api/daily/create",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.createDailyNote({
          source: optionalSource(body, "source") ?? "manual",
          ...optionalStringProp(body, "date"),
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "POST /api/notes/append",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.appendToNote({
          path: requiredString(body, "path"),
          content: requiredString(body, "content"),
          source: optionalSource(body, "source") ?? "manual",
          ...optionalStringProp(body, "heading"),
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "POST /api/notes/update-section",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.updateNoteSection({
          path: requiredString(body, "path"),
          heading: requiredString(body, "heading"),
          mode: requiredSectionMode(body, "mode"),
          content: requiredString(body, "content"),
          source: optionalSource(body, "source") ?? "manual",
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "POST /api/notes/link",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.linkNote({
          sourcePath: requiredString(body, "sourcePath"),
          targetPath: requiredString(body, "targetPath"),
          source: optionalSource(body, "source") ?? "manual",
          ...optionalStringProp(body, "heading"),
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "GET /api/notes/suggest-links",
      async (_request, response, url) => {
        const suggestions = await service.suggestLinks({
          path: requiredQuery(url, "path"),
          ...optionalQueryNumberProp(url, "limit"),
        });
        sendJson(response, 200, { success: true, result: suggestions });
      },
    ],
    [
      "POST /api/notes/trash",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.moveNoteToTrash({
          path: requiredString(body, "path"),
          source: optionalSource(body, "source") ?? "manual",
          ...optionalBooleanProp(body, "dryRun"),
          ...optionalStringProp(body, "confirmationToken"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "POST /api/notes/summarize",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.summarizeNote({
          path: requiredString(body, "path"),
          source: optionalSource(body, "source") ?? "manual",
          ...optionalStringProp(body, "targetFolder"),
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "GET /api/search",
      async (_request, response, url) => {
        const results = await service.searchVault({
          query: requiredQuery(url, "q"),
          ...optionalQueryStringProp(url, "folder"),
          ...optionalQueryNumberProp(url, "limit"),
        });
        sendJson(response, 200, { success: true, result: results });
      },
    ],
    [
      "POST /api/folders/create",
      async (request, response) => {
        const body = await readJsonBody(request);
        const result = await service.createFolder({
          path: requiredString(body, "path"),
          source: optionalSource(body, "source") ?? "manual",
          ...optionalBooleanProp(body, "dryRun"),
        });
        sendJson(response, 200, result);
      },
    ],
    [
      "GET /api/metrics",
      async (_request, response) => {
        sendJson(response, 200, {
          success: true,
          result: metrics.snapshot(),
        });
      },
    ],
    [
      "GET /api/audit/logs",
      async (_request, response) => {
        const logs = await readAuditLogs(options.vaultRootPath);
        sendJson(response, 200, { success: true, result: logs });
      },
    ],
  ]);

  return http.createServer((request, response) => {
    void handleRequest(request, response, routes, rateLimiter, metrics);
  });
}

export function startVaultApiServer(
  options: VaultApiServerOptions & { host?: string; port?: number },
) {
  const server = createVaultApiServer(options);
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 3077;

  server.listen(port, host);
  return server;
}

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  routes: Map<string, Handler>,
  rateLimiter: FixedWindowRateLimiter,
  metrics: ApiMetrics,
): Promise<void> {
  const startedAt = Date.now();
  const requestId = request.headers["x-request-id"]?.toString() || randomUUID();
  response.setHeader("x-request-id", requestId);

  try {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const routeKey = `${request.method ?? "GET"} ${url.pathname}`;
    metrics.recordRequest(routeKey, MUTABLE_ROUTES.has(routeKey));

    if (
      MUTABLE_ROUTES.has(routeKey) &&
      !rateLimiter.consume(clientKey(request))
    ) {
      sendJson(response, 429, {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many mutable requests in the current window",
        },
      });
      metrics.recordFailure(routeKey);
      metrics.recordLatency(Date.now() - startedAt);
      return;
    }

    const route = routes.get(routeKey);
    if (route === undefined) {
      sendJson(response, 404, {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Route not found",
        },
      });
      metrics.recordFailure(routeKey);
      metrics.recordLatency(Date.now() - startedAt);
      return;
    }

    await route(request, response, url);
    metrics.recordLatency(Date.now() - startedAt);
  } catch (error) {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const routeKey = `${request.method ?? "GET"} ${url.pathname}`;
    metrics.recordFailure(routeKey);
    metrics.recordLatency(Date.now() - startedAt);
    sendError(response, error);
  }
}

async function readJsonBody(request: IncomingMessage): Promise<JsonRecord> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.byteLength;

    if (size > 128 * 1024) {
      throw new RequestValidationError("Request body is too large");
    }

    chunks.push(buffer);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  const parsed = raw.length === 0 ? {} : JSON.parse(raw);

  if (!isRecord(parsed)) {
    throw new RequestValidationError("Request body must be a JSON object");
  }

  return parsed;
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

function sendError(response: ServerResponse, error: unknown): void {
  if (error instanceof RequestValidationError) {
    sendJson(response, 400, {
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: error.message,
      },
    });
    return;
  }

  if (error instanceof BridgeError) {
    sendJson(response, 400, {
      success: false,
      error: {
        code: error.code,
        message: error.message,
      },
    });
    return;
  }

  sendJson(response, 500, {
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: error instanceof Error ? error.message : String(error),
    },
  });
}

async function readAuditLogs(vaultRootPath: string): Promise<unknown[]> {
  return readAuditEvents({ vaultRootPath });
}

function requiredString(body: JsonRecord, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RequestValidationError(
      `Field "${key}" must be a non-empty string`,
    );
  }

  return value;
}

function optionalString(body: JsonRecord, key: string): string | undefined {
  const value = body[key];
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RequestValidationError(
      `Field "${key}" must be a non-empty string`,
    );
  }

  return value;
}

function optionalStringProp(
  body: JsonRecord,
  key: string,
): Record<string, string> {
  const value = optionalString(body, key);
  return value === undefined ? {} : { [key]: value };
}

function optionalBooleanProp(
  body: JsonRecord,
  key: string,
): Record<string, boolean> {
  const value = body[key];
  if (value === undefined) {
    return {};
  }

  if (typeof value !== "boolean") {
    throw new RequestValidationError(`Field "${key}" must be boolean`);
  }

  return { [key]: value };
}

function optionalStringArrayProp(
  body: JsonRecord,
  key: string,
): Record<string, string[]> {
  const value = body[key];
  if (value === undefined) {
    return {};
  }

  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new RequestValidationError(
      `Field "${key}" must be an array of strings`,
    );
  }

  return { [key]: value };
}

function optionalNoteTypeProp(
  body: JsonRecord,
  key: string,
): Record<string, NoteType> {
  const value = body[key];
  if (value === undefined) {
    return {};
  }

  if (typeof value !== "string" || !NOTE_TYPES.has(value as NoteType)) {
    throw new RequestValidationError(
      `Field "${key}" must be a valid note type`,
    );
  }

  return { [key]: value as NoteType };
}

function optionalSource(
  body: JsonRecord,
  key: string,
): OperationSource | undefined {
  const value = body[key];
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || !SOURCES.has(value as OperationSource)) {
    throw new RequestValidationError(`Field "${key}" must be a valid source`);
  }

  return value as OperationSource;
}

function optionalVariables(
  body: JsonRecord,
  key: string,
): Record<string, string | number | boolean | null> {
  const value = body[key];
  if (value === undefined) {
    return {};
  }

  if (!isRecord(value)) {
    throw new RequestValidationError(`Field "${key}" must be an object`);
  }

  const variables: Record<string, string | number | boolean | null> = {};
  for (const [variableKey, variableValue] of Object.entries(value)) {
    if (!/^[A-Za-z0-9_-]+$/u.test(variableKey)) {
      throw new RequestValidationError(
        `Variable "${variableKey}" has an invalid name`,
      );
    }

    if (
      typeof variableValue === "string" ||
      typeof variableValue === "number" ||
      typeof variableValue === "boolean" ||
      variableValue === null
    ) {
      variables[variableKey] = variableValue;
      continue;
    }

    throw new RequestValidationError(
      `Variable "${variableKey}" has an invalid value`,
    );
  }

  return variables;
}

function requiredSectionMode(
  body: JsonRecord,
  key: string,
): "replace" | "append" | "prepend" {
  const value = requiredString(body, key);

  if (value !== "replace" && value !== "append" && value !== "prepend") {
    throw new RequestValidationError(
      `Field "${key}" must be replace, append or prepend`,
    );
  }

  return value;
}

function requiredQuery(url: URL, key: string): string {
  const value = url.searchParams.get(key);
  if (value === null || value.trim().length === 0) {
    throw new RequestValidationError(`Query "${key}" is required`);
  }

  return value;
}

function optionalQueryStringProp(
  url: URL,
  key: string,
): Record<string, string> {
  const value = url.searchParams.get(key);
  return value === null || value.trim().length === 0 ? {} : { [key]: value };
}

function optionalQueryNumberProp(
  url: URL,
  key: string,
): Record<string, number> {
  const value = url.searchParams.get(key);
  if (value === null || value.trim().length === 0) {
    return {};
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new RequestValidationError(
      `Query "${key}" must be a positive integer`,
    );
  }

  return { [key]: parsed };
}

function normalizeNoteFilename(title: string): string {
  return title.trim().replace(/\s+/g, " ");
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clientKey(request: IncomingMessage): string {
  return request.socket.remoteAddress ?? "local";
}

class RequestValidationError extends Error {}

class FixedWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly buckets = new Map<
    string,
    { count: number; resetAt: number }
  >();

  constructor(options: { maxRequests: number; windowMs: number }) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
  }

  consume(key: string): boolean {
    const now = Date.now();
    const bucket = this.buckets.get(key);

    if (bucket === undefined || bucket.resetAt <= now) {
      this.buckets.set(key, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return true;
    }

    if (bucket.count >= this.maxRequests) {
      return false;
    }

    bucket.count += 1;
    return true;
  }
}

class ApiMetrics {
  private totalRequests = 0;
  private mutableRequests = 0;
  private failedRequests = 0;
  private totalLatencyMs = 0;
  private readonly routes = new Map<string, number>();
  private readonly failuresByRoute = new Map<string, number>();

  recordRequest(routeKey: string, mutable: boolean): void {
    this.totalRequests += 1;
    this.routes.set(routeKey, (this.routes.get(routeKey) ?? 0) + 1);

    if (mutable) {
      this.mutableRequests += 1;
    }
  }

  recordFailure(routeKey: string): void {
    this.failedRequests += 1;
    this.failuresByRoute.set(
      routeKey,
      (this.failuresByRoute.get(routeKey) ?? 0) + 1,
    );
  }

  recordLatency(latencyMs: number): void {
    this.totalLatencyMs += latencyMs;
  }

  snapshot() {
    return {
      totalRequests: this.totalRequests,
      mutableRequests: this.mutableRequests,
      failedRequests: this.failedRequests,
      averageLatencyMs:
        this.totalRequests === 0
          ? 0
          : Math.round(this.totalLatencyMs / this.totalRequests),
      routes: Object.fromEntries(this.routes),
      failuresByRoute: Object.fromEntries(this.failuresByRoute),
    };
  }
}
