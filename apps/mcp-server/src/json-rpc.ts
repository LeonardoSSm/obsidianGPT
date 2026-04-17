import type { VaultApplicationService } from "@obsidian-vault-bridge/application";
import {
  createMcpToolDefinitions,
  executeMcpTool,
  type McpToolName,
} from "./tools.js";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: unknown;
}

export interface JsonRpcSuccess {
  jsonrpc: "2.0";
  id: string | number | null;
  result: unknown;
}

export interface JsonRpcFailure {
  jsonrpc: "2.0";
  id: string | number | null;
  error: {
    code: number;
    message: string;
  };
}

export type JsonRpcResponse = JsonRpcSuccess | JsonRpcFailure;

export async function handleJsonRpcRequest(
  service: VaultApplicationService,
  request: JsonRpcRequest,
): Promise<JsonRpcResponse | undefined> {
  const id = request.id ?? null;

  try {
    switch (request.method) {
      case "initialize":
        return success(id, {
          protocolVersion: "2024-11-05",
          serverInfo: {
            name: "obsidian-vault-bridge",
            version: "0.1.0",
          },
          capabilities: {
            tools: {},
          },
        });

      case "notifications/initialized":
        return undefined;

      case "tools/list":
        return success(id, {
          tools: createMcpToolDefinitions().map((definition) => ({
            name: definition.name,
            description: definition.description,
            inputSchema: definition.inputSchema,
          })),
        });

      case "tools/call": {
        const params = assertRecord(request.params, "params");
        const name = assertToolName(params["name"]);
        const args =
          params["arguments"] === undefined
            ? {}
            : assertRecord(params["arguments"], "arguments");
        const result = await executeMcpTool(service, name, args);

        return success(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify(result),
            },
          ],
        });
      }

      default:
        return failure(id, -32601, `Unsupported MCP method: ${request.method}`);
    }
  } catch (error) {
    return failure(
      id,
      -32602,
      error instanceof Error ? error.message : String(error),
    );
  }
}

export function parseJsonRpcLine(line: string): JsonRpcRequest {
  const parsed = JSON.parse(line) as unknown;

  if (!isRecord(parsed)) {
    throw new Error("JSON-RPC message must be an object");
  }

  if (parsed["jsonrpc"] !== "2.0") {
    throw new Error('JSON-RPC message must include "jsonrpc": "2.0"');
  }

  if (typeof parsed["method"] !== "string") {
    throw new Error("JSON-RPC message must include a method string");
  }

  const id = parsed["id"];

  return {
    jsonrpc: "2.0",
    method: parsed["method"],
    ...(id === undefined || isJsonRpcId(id) ? { id: id ?? null } : {}),
    ...(parsed["params"] !== undefined ? { params: parsed["params"] } : {}),
  };
}

function success(id: string | number | null, result: unknown): JsonRpcSuccess {
  return {
    jsonrpc: "2.0",
    id,
    result,
  };
}

function failure(
  id: string | number | null,
  code: number,
  message: string,
): JsonRpcFailure {
  return {
    jsonrpc: "2.0",
    id,
    error: {
      code,
      message,
    },
  };
}

function assertRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`${label} must be an object`);
  }

  return value;
}

function assertToolName(value: unknown): McpToolName {
  if (typeof value !== "string") {
    throw new Error("Tool name must be a string");
  }

  const names = new Set(createMcpToolDefinitions().map((tool) => tool.name));
  if (!names.has(value as McpToolName)) {
    throw new Error(`Unknown tool: ${value}`);
  }

  return value as McpToolName;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJsonRpcId(value: unknown): value is string | number | null {
  return (
    typeof value === "string" || typeof value === "number" || value === null
  );
}
