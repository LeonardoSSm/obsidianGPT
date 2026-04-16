import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createTempVault } from "@obsidian-vault-bridge/test-utils";
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";
import { VaultApplicationService } from "./vault-application-service.js";

describe("VaultApplicationService", () => {
  it("captures free text into Inbox with a timestamped note", async () => {
    const vault = await createTempVault();
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({
        rootPath: vault.rootPath,
        clock: () => new Date("2026-04-16T12:34:56.000Z"),
        idFactory: () => "fixed-id",
      }),
      clock: () => new Date("2026-04-16T12:34:56.000Z"),
    });

    const result = await service.captureInbox({
      content: "Ideia para organizar notas por contexto.",
      source: "manual",
    });

    expect(result.result.path).toBe("Inbox/2026-04-16-12-34-56.md");
    const content = await readFile(
      path.join(vault.rootPath, "Inbox/2026-04-16-12-34-56.md"),
      "utf8",
    );
    expect(content).toContain("type: capture");
    expect(content).toContain(
      "## Resumo\n\nIdeia para organizar notas por contexto.",
    );
  });

  it("keeps captureInbox dry-run side-effect free", async () => {
    const vault = await createTempVault();
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({
        rootPath: vault.rootPath,
        clock: () => new Date("2026-04-16T12:34:56.000Z"),
        idFactory: () => "fixed-id",
      }),
      clock: () => new Date("2026-04-16T12:34:56.000Z"),
    });

    const result = await service.captureInbox({
      content: "Dry run capture.",
      source: "manual",
      dryRun: true,
    });

    expect(result.dryRun).toBe(true);
    await expect(
      readFile(
        path.join(vault.rootPath, "Inbox/2026-04-16-12-34-56.md"),
        "utf8",
      ),
    ).rejects.toThrow();
  });

  it("creates notes from vault templates", async () => {
    const vault = await createTempVault({
      files: {
        "Templates/project-default.md": `---
title: Project Default
---

## Resumo

{{summary}}

Owner: {{owner}}
`,
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({
        rootPath: vault.rootPath,
        clock: () => new Date("2026-04-16T12:34:56.000Z"),
        idFactory: () => "fixed-id",
      }),
    });

    const result = await service.createNoteFromTemplate({
      folder: "Projects",
      title: "Obsidian Bridge",
      type: "project",
      template: "project-default",
      variables: {
        summary: "Local-first bridge.",
        owner: "Leonardo",
      },
      source: "manual",
    });

    expect(result.result.path).toBe("Projects/Obsidian Bridge.md");
    const content = await readFile(
      path.join(vault.rootPath, "Projects/Obsidian Bridge.md"),
      "utf8",
    );
    expect(content).toContain("template: Templates/project-default.md");
    expect(content).toContain("Local-first bridge.");
    expect(content).toContain("Owner: Leonardo");
  });

  it("creates daily notes from the default daily template", async () => {
    const vault = await createTempVault({
      files: {
        "Templates/daily-default.md":
          "---\ntitle: Daily\n---\n\nDaily {{date}}",
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({
        rootPath: vault.rootPath,
        clock: () => new Date("2026-04-16T12:34:56.000Z"),
        idFactory: () => "fixed-id",
      }),
      clock: () => new Date("2026-04-16T12:34:56.000Z"),
    });

    const result = await service.createDailyNote({
      source: "manual",
    });

    expect(result.result.path).toBe("Daily/2026-04-16.md");
    const content = await readFile(
      path.join(vault.rootPath, "Daily/2026-04-16.md"),
      "utf8",
    );
    expect(content).toContain("Daily 2026-04-16");
  });

  it("searches notes through the lexical index", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": `---
title: MCP
tags:
  - protocol
---

## Resumo

Protocol notes.
`,
        "Projects/Obsidian Bridge.md": `---
title: Obsidian Bridge
tags:
  - obsidian
---

## Resumo

Local-first bridge.
`,
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({ rootPath: vault.rootPath }),
    });

    const results = await service.searchVault({
      query: "obsidian bridge",
      folder: "Projects",
    });

    expect(results.map((result) => result.path)).toEqual([
      "Projects/Obsidian Bridge.md",
    ]);
  });

  it("links notes with wikilinks under the Links heading", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Bridge.md": `---
title: Bridge
---

## Links
`,
        "Knowledge/MCP.md": `---
title: MCP
---

## Resumo

Protocol.
`,
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({
        rootPath: vault.rootPath,
        clock: () => new Date("2026-04-16T12:34:56.000Z"),
        idFactory: () => "fixed-id",
      }),
      idFactory: () => "app-id",
    });

    const result = await service.linkNote({
      sourcePath: "Projects/Bridge.md",
      targetPath: "Knowledge/MCP.md",
      source: "manual",
    });

    expect(result.result.wikilink).toBe("[[Knowledge/MCP]]");
    const content = await readFile(
      path.join(vault.rootPath, "Projects/Bridge.md"),
      "utf8",
    );
    expect(content).toContain("## Links\n\n- [[Knowledge/MCP]]");
  });

  it("does not duplicate existing wikilinks", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Bridge.md": `---
title: Bridge
---

## Links

- [[Knowledge/MCP]]
`,
        "Knowledge/MCP.md": `---
title: MCP
---

Body.
`,
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({ rootPath: vault.rootPath }),
      idFactory: () => "app-id",
    });

    const result = await service.linkNote({
      sourcePath: "Projects/Bridge.md",
      targetPath: "Knowledge/MCP.md",
      source: "manual",
    });

    expect(result.result.alreadyLinked).toBe(true);
    expect(result.affectedFiles).toEqual([]);
  });

  it("suggests related links using lexical heuristics", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Bridge.md": `---
title: Obsidian Bridge
tags:
  - obsidian
---

Local-first MCP bridge for notes.
`,
        "Knowledge/MCP.md": `---
title: MCP
tags:
  - protocol
---

MCP connects tools and local-first hosts.
`,
        "Archive/Unrelated.md": `---
title: Garden
---

Plants and watering.
`,
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({ rootPath: vault.rootPath }),
    });

    const suggestions = await service.suggestLinks({
      path: "Projects/Bridge.md",
    });

    expect(suggestions[0]?.path).toBe("Knowledge/MCP.md");
  });

  it("creates summary notes with the local summarization provider", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": `---
title: MCP
---

## Resumo

MCP connects tools to compatible hosts. It should be exposed as an adapter. The core remains local-first.
`,
      },
    });
    const service = new VaultApplicationService({
      vault: new VaultFileSystem({
        rootPath: vault.rootPath,
        clock: () => new Date("2026-04-16T12:34:56.000Z"),
        idFactory: () => "fixed-id",
      }),
    });

    const result = await service.summarizeNote({
      path: "Knowledge/MCP.md",
      source: "manual",
      options: {
        maxSentences: 2,
      },
    });

    expect(result.result.path).toBe("Knowledge/Summaries/MCP Summary.md");
    const content = await readFile(
      path.join(vault.rootPath, "Knowledge/Summaries/MCP Summary.md"),
      "utf8",
    );
    expect(content).toContain("type: summary");
    expect(content).toContain("MCP connects tools");
    expect(content).toContain("- [[Knowledge/MCP]]");
  });
});
