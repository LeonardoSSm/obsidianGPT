import { describe, expect, it } from "vitest";
import { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { createTempVault } from "@obsidian-vault-bridge/test-utils";
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";
import { createMcpToolDefinitions, executeMcpTool } from "./tools.js";

describe("mcp tools", () => {
  it("defines high-level tools without raw filesystem access", () => {
    const names = createMcpToolDefinitions().map((tool) => tool.name);

    expect(names).toContain("capture_in_inbox");
    expect(names).toContain("read_note");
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
});
