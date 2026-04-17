import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createTempVault } from "@obsidian-vault-bridge/test-utils";
import { loadVaultApiRuntimeConfig } from "./config.js";
import { createVaultApiServer } from "./server.js";

const servers: ReturnType<typeof createVaultApiServer>[] = [];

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

describe("vault-api", () => {
  it("keeps a local host default and accepts HOST overrides for containers", () => {
    expect(loadVaultApiRuntimeConfig({}).host).toBe("127.0.0.1");
    expect(loadVaultApiRuntimeConfig({ HOST: "0.0.0.0" }).host).toBe("0.0.0.0");
  });

  it("serves health and public config", async () => {
    const vault = await createTempVault();
    const baseUrl = await startTestServer(vault.rootPath);

    const health = await getJson(`${baseUrl}/api/health`);
    const config = await getJson(`${baseUrl}/api/config/public`);

    expect(health.success).toBe(true);
    expect(config.result.capabilities).toContain("captureInbox");
  });

  it("adds request ids and exposes API metrics", async () => {
    const vault = await createTempVault();
    const baseUrl = await startTestServer(vault.rootPath);

    const response = await fetch(`${baseUrl}/api/health`);
    await response.json();
    const metrics = await getJson(`${baseUrl}/api/metrics`);

    expect(response.headers.get("x-request-id")).toBeTruthy();
    expect(metrics.result.totalRequests).toBeGreaterThanOrEqual(2);
    expect(metrics.result.routes["GET /api/health"]).toBe(1);
  });

  it("moves notes to logical trash with dry-run confirmation", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Trash Me.md": "---\ntitle: Trash Me\n---\n\nBody",
      },
    });
    const baseUrl = await startTestServer(vault.rootPath);

    const preview = await postJson(`${baseUrl}/api/notes/trash`, {
      path: "Projects/Trash Me.md",
      source: "manual",
      dryRun: true,
    });
    const result = await postJson(`${baseUrl}/api/notes/trash`, {
      path: "Projects/Trash Me.md",
      source: "manual",
      confirmationToken: preview.confirmation.token,
    });

    expect(preview.confirmation.required).toBe(true);
    expect(result.result.moved).toBe(true);
    await expect(
      readFile(path.join(vault.rootPath, "Projects/Trash Me.md"), "utf8"),
    ).rejects.toThrow();
    expect(
      await readFile(
        path.join(
          vault.rootPath,
          "Archive/_Trash/2026-04-16-12-34-56-Trash Me.md",
        ),
        "utf8",
      ),
    ).toContain("Body");
  });

  it("serves the OpenAPI document", async () => {
    const vault = await createTempVault();
    const baseUrl = await startTestServer(vault.rootPath);

    const openApi = await getJson(`${baseUrl}/api/openapi.json`);

    expect(openApi.openapi).toBe("3.1.0");
    expect(openApi.paths["/api/capture"].post.summary).toContain("Capture");
  });

  it("captures content through the HTTP API", async () => {
    const vault = await createTempVault();
    const baseUrl = await startTestServer(vault.rootPath);

    const response = await postJson(`${baseUrl}/api/capture`, {
      content: "API capture",
      source: "manual",
    });

    expect(response.success).toBe(true);
    expect(response.result.path).toMatch(/^Inbox\/.+\.md$/u);
    const content = await readFile(
      path.join(vault.rootPath, response.result.path),
      "utf8",
    );
    expect(content).toContain("API capture");
  });

  it("creates notes from template and searches them", async () => {
    const vault = await createTempVault({
      files: {
        "Templates/project-default.md":
          "---\ntitle: Template\n---\n\n{{summary}}",
      },
    });
    const baseUrl = await startTestServer(vault.rootPath);

    const created = await postJson(
      `${baseUrl}/api/notes/create-from-template`,
      {
        folder: "Projects",
        title: "Obsidian Bridge",
        type: "project",
        template: "project-default",
        variables: {
          summary: "Local-first bridge",
        },
        source: "manual",
      },
    );
    const search = await getJson(`${baseUrl}/api/search?q=obsidian+bridge`);

    expect(created.result.path).toBe("Projects/Obsidian Bridge.md");
    expect(search.result[0].path).toBe("Projects/Obsidian Bridge.md");
  });

  it("suggests links through the HTTP API", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Bridge.md": "---\ntitle: Obsidian Bridge\n---\n\nMCP bridge",
        "Knowledge/MCP.md": "---\ntitle: MCP\n---\n\nBridge protocol",
      },
    });
    const baseUrl = await startTestServer(vault.rootPath);

    const suggestions = await getJson(
      `${baseUrl}/api/notes/suggest-links?path=Projects/Bridge.md`,
    );

    expect(suggestions.result[0].path).toBe("Knowledge/MCP.md");
  });

  it("validates request bodies", async () => {
    const vault = await createTempVault();
    const baseUrl = await startTestServer(vault.rootPath);

    const response = await postJson(`${baseUrl}/api/notes/append`, {
      path: "Missing content",
    });

    expect(response.success).toBe(false);
    expect(response.error.code).toBe("VALIDATION_ERROR");
  });
});

async function startTestServer(vaultRootPath: string): Promise<string> {
  const server = createVaultApiServer({
    vaultRootPath,
    clock: () => new Date("2026-04-16T12:34:56.000Z"),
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
