import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createTempVault } from "@obsidian-vault-bridge/test-utils";
import { runCli } from "./cli.js";

describe("cli", () => {
  it("captures content into the configured vault", async () => {
    const vault = await createTempVault();
    const output: string[] = [];

    const exitCode = await runCli(
      ["capture", "--content", "CLI capture", "--vault", vault.rootPath],
      {
        stdout: (text) => output.push(text),
        stderr: (text) => output.push(text),
        env: {},
      },
    );

    const payload = JSON.parse(output[0] ?? "{}") as {
      result: { path: string };
    };
    const content = await readFile(
      path.join(vault.rootPath, payload.result.path),
      "utf8",
    );
    expect(exitCode).toBe(0);
    expect(content).toContain("CLI capture");
  });

  it("searches notes from the configured vault", async () => {
    const vault = await createTempVault({
      files: {
        "Projects/Bridge.md": "---\ntitle: Bridge\n---\n\nObsidian bridge.",
      },
    });
    const output: string[] = [];

    const exitCode = await runCli(
      ["search", "--query", "obsidian", "--vault", vault.rootPath],
      {
        stdout: (text) => output.push(text),
        stderr: (text) => output.push(text),
        env: {},
      },
    );

    const payload = JSON.parse(output[0] ?? "[]") as Array<{ path: string }>;
    expect(exitCode).toBe(0);
    expect(payload[0]?.path).toBe("Projects/Bridge.md");
  });
});
