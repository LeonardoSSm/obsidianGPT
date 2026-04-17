import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { createTempVault } from "@obsidian-vault-bridge/test-utils";
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";
import { handleJsonRpcRequest } from "./json-rpc.js";
import { createMcpToolDefinitions, executeMcpTool } from "./tools.js";

describe("mcp tools", () => {
  it("defines high-level tools without raw filesystem access", () => {
    const names = createMcpToolDefinitions().map((tool) => tool.name);

    expect(names).toContain("capture_in_inbox");
    expect(names).toContain("read_note");
    expect(names).toContain("move_note_to_trash");
    expect(names).not.toContain("write_anything_anywhere");
  });

  it("executes read_note through application service", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": "---\ntitle: MCP\n---\n\nBody",
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({ rootPath: vault.rootPath }),
    });

    const result = await executeMcpTool(service, "read_note", {
      path: "Knowledge/MCP.md",
    });

    expect((result as { path: string }).path).toBe("Knowledge/MCP.md");
  });

  it("handles tools/list through the JSON-RPC stdio runtime shape", async () => {
    const vault = await createTempVault();
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({ rootPath: vault.rootPath }),
    });

    const response = await handleJsonRpcRequest(service, {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    });

    expect(response?.jsonrpc).toBe("2.0");
    expect(JSON.stringify(response)).toContain("capture_in_inbox");
  });

  it("calls tools through JSON-RPC and returns MCP text content", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": "---\ntitle: MCP\n---\n\nBody",
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({ rootPath: vault.rootPath }),
    });

    const response = await handleJsonRpcRequest(service, {
      jsonrpc: "2.0",
      id: "call-1",
      method: "tools/call",
      params: {
        name: "read_note",
        arguments: {
          path: "Knowledge/MCP.md",
        },
      },
    });

    expect(JSON.stringify(response)).toContain("Knowledge/MCP.md");
    expect(JSON.stringify(response)).toContain('"type":"text"');
  });

  it("runs a JSON-RPC tool call end to end against a temp vault", async () => {
    const vault = await createTempVault();
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({
        rootPath: vault.rootPath,
        clock: () => new Date("2026-04-16T12:34:56.000Z"),
        idFactory: () => "fixed-id",
      }),
      clock: () => new Date("2026-04-16T12:34:56.000Z"),
    });

    const response = await handleJsonRpcRequest(service, {
      jsonrpc: "2.0",
      id: "capture-1",
      method: "tools/call",
      params: {
        name: "capture_in_inbox",
        arguments: {
          content: "Captured through JSON-RPC",
        },
      },
    });

    expect(JSON.stringify(response)).toContain("Inbox/2026-04-16-12-34-56.md");
    expect(
      await readFile(
        path.join(vault.rootPath, "Inbox/2026-04-16-12-34-56.md"),
        "utf8",
      ),
    ).toContain("Captured through JSON-RPC");
  });
});
