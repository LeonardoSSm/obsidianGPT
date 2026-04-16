import { mkdir, symlink } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PathPolicyError } from "@obsidian-vault-bridge/domain";
import { createTempVault } from "@obsidian-vault-bridge/test-utils";
import { normalizeVaultPath, resolveVaultTarget } from "./path-policy.js";

describe("normalizeVaultPath", () => {
  it("normalizes relative markdown paths", () => {
    expect(
      normalizeVaultPath("Projects/Obsidian Bridge.md", { kind: "file" }),
    ).toEqual({
      relativePath: "Projects/Obsidian Bridge.md",
      segments: ["Projects", "Obsidian Bridge.md"],
      extension: ".md",
    });
  });

  it("rejects traversal segments", () => {
    expect(() => normalizeVaultPath("../Secrets.md", { kind: "file" })).toThrow(
      PathPolicyError,
    );
  });

  it("rejects absolute paths", () => {
    expect(() =>
      normalizeVaultPath(path.resolve("outside.md"), { kind: "file" }),
    ).toThrow(PathPolicyError);
  });

  it("rejects non-markdown file writes", () => {
    expect(() =>
      normalizeVaultPath("System/token.txt", { kind: "file" }),
    ).toThrow(PathPolicyError);
  });

  it("rejects invalid filename characters", () => {
    expect(() =>
      normalizeVaultPath("Projects/Bad:Name.md", { kind: "file" }),
    ).toThrow(PathPolicyError);
  });
});

describe("resolveVaultTarget", () => {
  it("keeps resolved targets inside the real vault root", async () => {
    const vault = await createTempVault();
    const target = await resolveVaultTarget(
      vault.rootPath,
      "Inbox/Capture.md",
      {
        kind: "file",
      },
    );

    expect(target.absolutePath.startsWith(vault.rootPath)).toBe(true);
  });

  it("rejects symlink escape through existing ancestors", async () => {
    const vault = await createTempVault();
    const outside = path.join(vault.parentPath, "outside");
    await mkdir(outside);
    await symlink(
      outside,
      path.join(vault.rootPath, "LinkedOutside"),
      "junction",
    );

    await expect(
      resolveVaultTarget(vault.rootPath, "LinkedOutside/Secret.md", {
        kind: "file",
      }),
    ).rejects.toThrow(PathPolicyError);
  });
});
