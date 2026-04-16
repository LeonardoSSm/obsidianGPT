import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  readAuditEvents,
  type SnapshotContext,
} from "@obsidian-vault-bridge/audit";
import { createTempVault } from "@obsidian-vault-bridge/test-utils";
import { VaultFileSystem } from "./vault-file-system.js";

describe("VaultFileSystem", () => {
  it("reads markdown notes with frontmatter", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": `---
id: note-mcp
title: MCP
type: reference
tags:
  - protocol
---

## Resumo

Model Context Protocol.`,
      },
    });
    const fs = new VaultFileSystem({ rootPath: vault.rootPath });

    const note = await fs.readNote("Knowledge/MCP.md");

    expect(note.frontmatter.title).toBe("MCP");
    expect(note.body).toContain("Model Context Protocol");
  });

  it("lists markdown notes recursively", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": "---\ntitle: MCP\n---\n\nBody",
        "Projects/Bridge.md": "---\ntitle: Bridge\n---\n\nBody",
        "Projects/readme.txt": "not markdown",
      },
    });
    const fs = new VaultFileSystem({ rootPath: vault.rootPath });

    const notes = await fs.listMarkdownNotes();

    expect(notes.map((note) => note.path)).toEqual([
      "Knowledge/MCP.md",
      "Projects/Bridge.md",
    ]);
  });

  it("lists markdown notes within a folder", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": "---\ntitle: MCP\n---\n\nBody",
        "Projects/Bridge.md": "---\ntitle: Bridge\n---\n\nBody",
      },
    });
    const fs = new VaultFileSystem({ rootPath: vault.rootPath });

    const notes = await fs.listMarkdownNotes({ folder: "Projects" });

    expect(notes.map((note) => note.path)).toEqual(["Projects/Bridge.md"]);
  });

  it("creates markdown notes with default frontmatter and audit log", async () => {
    const vault = await createTempVault();
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T00:00:00.000Z"),
      idFactory: () => "fixed-id",
    });

    const result = await fs.createMarkdownNote({
      path: "Projects/Bridge.md",
      title: "Bridge",
      type: "project",
      source: "manual",
      tags: ["obsidian"],
      body: "## Resumo\n\nPrimeira nota.",
    });

    expect(result.success).toBe(true);
    expect(result.affectedFiles).toEqual(["Projects/Bridge.md"]);
    expect(result.diffSummary[0]?.preview).toContain("+title: Bridge");

    const content = await readFile(
      path.join(vault.rootPath, "Projects/Bridge.md"),
      "utf8",
    );
    expect(content).toContain("title: Bridge");
    expect(content).toContain("type: project");
    expect(content).toContain("## Resumo");

    const auditLog = await readFile(
      path.join(vault.rootPath, "System/audit.log.jsonl"),
      "utf8",
    );
    expect(auditLog).toContain("createMarkdownNote");

    const auditEvents = await readAuditEvents({
      vaultRootPath: vault.rootPath,
    });
    expect(auditEvents[0]?.command).toBe("createMarkdownNote");
  });

  it("calls the configured snapshotter before mutations", async () => {
    const vault = await createTempVault();
    const snapshots: SnapshotContext[] = [];
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T00:00:00.000Z"),
      idFactory: () => "fixed-id",
      snapshotter: {
        async snapshot(context) {
          snapshots.push(context);
        },
      },
    });

    await fs.createMarkdownNote({
      path: "Projects/Snapshot.md",
      title: "Snapshot",
      source: "manual",
    });

    expect(snapshots).toEqual([
      {
        operationId: "fixed-id",
        source: "manual",
        command: "createMarkdownNote",
        affectedFiles: ["Projects/Snapshot.md"],
      },
    ]);
  });

  it("does not write files during dry-run", async () => {
    const vault = await createTempVault();
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T00:00:00.000Z"),
      idFactory: () => "fixed-id",
    });

    const result = await fs.createMarkdownNote({
      path: "Inbox/Dry Run.md",
      title: "Dry Run",
      source: "manual",
      body: "No write.",
      dryRun: true,
    });

    expect(result.dryRun).toBe(true);
    await expect(
      readFile(path.join(vault.rootPath, "Inbox/Dry Run.md"), "utf8"),
    ).rejects.toThrow();
  });

  it("previews trash moves with a confirmation token without moving files", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Trash Me.md": "---\ntitle: Trash Me\n---\n\nBody",
      },
    });
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T12:34:56.000Z"),
      idFactory: () => "fixed-id",
    });

    const result = await fs.moveNoteToTrash({
      path: "Projects/Trash Me.md",
      source: "manual",
      dryRun: true,
    });

    expect(result.confirmation?.required).toBe(true);
    expect(result.confirmation?.token).toHaveLength(64);
    expect(result.result.trashPath).toBe(
      "Archive/_Trash/2026-04-16-12-34-56-Trash Me.md",
    );
    expect(
      await readFile(path.join(vault.rootPath, "Projects/Trash Me.md"), "utf8"),
    ).toContain("Body");
    await expect(
      readFile(
        path.join(
          vault.rootPath,
          "Archive/_Trash/2026-04-16-12-34-56-Trash Me.md",
        ),
        "utf8",
      ),
    ).rejects.toThrow();
  });

  it("moves notes to logical trash only with explicit confirmation", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Trash Me.md": "---\ntitle: Trash Me\n---\n\nBody",
      },
    });
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T12:34:56.000Z"),
      idFactory: () => "fixed-id",
    });

    const preview = await fs.moveNoteToTrash({
      path: "Projects/Trash Me.md",
      source: "manual",
      dryRun: true,
    });
    const confirmationToken = preview.confirmation?.token;
    expect(confirmationToken).toBeDefined();
    if (confirmationToken === undefined) {
      throw new Error("Expected a confirmation token");
    }
    const result = await fs.moveNoteToTrash({
      path: "Projects/Trash Me.md",
      source: "manual",
      confirmationToken,
    });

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

    const auditLog = await readFile(
      path.join(vault.rootPath, "System/audit.log.jsonl"),
      "utf8",
    );
    expect(auditLog).toContain("moveNoteToTrash");
  });

  it("creates folders inside the vault and records audit", async () => {
    const vault = await createTempVault();
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T00:00:00.000Z"),
      idFactory: () => "fixed-id",
    });

    const result = await fs.createFolder({
      path: "Projects/Obsidian Bridge",
      source: "manual",
    });

    expect(result.result.created).toBe(true);
    expect(
      (
        await stat(path.join(vault.rootPath, "Projects/Obsidian Bridge"))
      ).isDirectory(),
    ).toBe(true);

    const auditLog = await readFile(
      path.join(vault.rootPath, "System/audit.log.jsonl"),
      "utf8",
    );
    expect(auditLog).toContain("createFolder");
  });

  it("appends content under a heading and updates frontmatter timestamp", async () => {
    const vault = await createTempVault({
      files: {
        "Daily/2026-04-16.md": `---
id: daily
title: 2026-04-16
type: daily
status: active
tags:
  - daily
created_at: 2026-04-16T00:00:00.000Z
updated_at: 2026-04-16T00:00:00.000Z
source: system
---

## Tarefas

- A
`,
      },
    });
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T12:00:00.000Z"),
      idFactory: () => "fixed-id",
    });

    await fs.appendToNote({
      path: "Daily/2026-04-16.md",
      heading: "Tarefas",
      content: "- B",
      source: "manual",
    });

    const content = await readFile(
      path.join(vault.rootPath, "Daily/2026-04-16.md"),
      "utf8",
    );
    expect(content).toContain('updated_at: "2026-04-16T12:00:00.000Z"');
    expect(content).toContain("## Tarefas\n\n- A\n\n- B");
  });

  it("replaces a note section by heading", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Bridge.md": `---
id: bridge
title: Bridge
type: project
status: active
tags:
created_at: 2026-04-16T00:00:00.000Z
updated_at: 2026-04-16T00:00:00.000Z
source: system
---

## Resumo

Velho

## Links
`,
      },
    });
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T12:00:00.000Z"),
      idFactory: () => "fixed-id",
    });

    const result = await fs.updateNoteSection({
      path: "Projects/Bridge.md",
      heading: "Resumo",
      mode: "replace",
      content: "Novo",
      source: "manual",
    });

    expect(result.result.sectionFound).toBe(true);
    const content = await readFile(
      path.join(vault.rootPath, "Projects/Bridge.md"),
      "utf8",
    );
    expect(content).toContain("## Resumo\n\nNovo\n\n## Links");
    expect(content).not.toContain("Velho");
  });

  it("does not update note files during dry-run", async () => {
    const vault = await createTempVault({
      files: {
        "Knowledge/MCP.md": `---
id: mcp
title: MCP
type: reference
status: active
tags:
created_at: 2026-04-16T00:00:00.000Z
updated_at: 2026-04-16T00:00:00.000Z
source: system
---

## Links
`,
      },
    });
    const fs = new VaultFileSystem({
      rootPath: vault.rootPath,
      clock: () => new Date("2026-04-16T12:00:00.000Z"),
      idFactory: () => "fixed-id",
    });

    const before = await readFile(
      path.join(vault.rootPath, "Knowledge/MCP.md"),
      "utf8",
    );
    const result = await fs.updateNoteSection({
      path: "Knowledge/MCP.md",
      heading: "Links",
      mode: "append",
      content: "- [[Obsidian]]",
      source: "manual",
      dryRun: true,
    });
    const after = await readFile(
      path.join(vault.rootPath, "Knowledge/MCP.md"),
      "utf8",
    );

    expect(result.dryRun).toBe(true);
    expect(result.diffSummary[0]?.preview).toContain("+");
    expect(after).toBe(before);
  });
});
