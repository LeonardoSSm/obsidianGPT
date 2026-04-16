import { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";

export interface CliRuntime {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  env: Record<string, string | undefined>;
}

export async function runCli(
  argv: string[],
  runtime: CliRuntime,
): Promise<number> {
  const [command, ...args] = argv;
  const flags = parseFlags(args);
  const vaultRootPath =
    optionalFlagValue(flags, "vault") ??
    runtime.env["VAULT_ROOT"] ??
    "examples/sample-vault";
  const service = new VaultApplicationService({
    vault: new VaultFileSystem({ rootPath: vaultRootPath }),
  });

  try {
    if (command === "read") {
      writeJson(runtime, await service.readNote(requiredFlag(flags, "path")));
      return 0;
    }

    if (command === "capture") {
      writeJson(
        runtime,
        await service.captureInbox({
          content: requiredFlag(flags, "content"),
          source: "manual",
          ...optionalStringFlag(flags, "title"),
          ...optionalDryRunFlag(flags),
        }),
      );
      return 0;
    }

    if (command === "create") {
      writeJson(
        runtime,
        await service.createNote({
          path: requiredFlag(flags, "path"),
          title: requiredFlag(flags, "title"),
          source: "manual",
          ...optionalStringFlag(flags, "body"),
          ...optionalDryRunFlag(flags),
        }),
      );
      return 0;
    }

    if (command === "append") {
      writeJson(
        runtime,
        await service.appendToNote({
          path: requiredFlag(flags, "path"),
          content: requiredFlag(flags, "content"),
          source: "manual",
          ...optionalStringFlag(flags, "heading"),
          ...optionalDryRunFlag(flags),
        }),
      );
      return 0;
    }

    if (command === "search") {
      writeJson(
        runtime,
        await service.searchVault({
          query: requiredFlag(flags, "query"),
          ...optionalStringFlag(flags, "folder"),
        }),
      );
      return 0;
    }

    if (command === "folder:create") {
      writeJson(
        runtime,
        await service.createFolder({
          path: requiredFlag(flags, "path"),
          source: "manual",
          ...optionalDryRunFlag(flags),
        }),
      );
      return 0;
    }

    runtime.stderr(usage());
    return 1;
  } catch (error) {
    runtime.stderr(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

function parseFlags(args: string[]): Record<string, string | boolean> {
  const flags: Record<string, string | boolean> = {};

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === undefined || !arg.startsWith("--")) {
      throw new Error(`Unexpected argument: ${arg ?? ""}`);
    }

    const key = arg.slice(2);
    const next = args[index + 1];
    if (next === undefined || next.startsWith("--")) {
      flags[key] = true;
      continue;
    }

    flags[key] = next;
    index += 1;
  }

  return flags;
}

function requiredFlag(
  flags: Record<string, string | boolean>,
  key: string,
): string {
  const value = flags[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing required flag --${key}`);
  }

  return value;
}

function optionalFlagValue(
  flags: Record<string, string | boolean>,
  key: string,
): string | undefined {
  const value = flags[key];
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new Error(`Flag --${key} requires a value`);
  }

  return value;
}

function optionalStringFlag(
  flags: Record<string, string | boolean>,
  key: string,
): Record<string, string> {
  const value = flags[key];
  if (value === undefined) {
    return {};
  }

  if (typeof value !== "string") {
    throw new Error(`Flag --${key} requires a value`);
  }

  return { [key]: value };
}

function optionalDryRunFlag(flags: Record<string, string | boolean>): {
  dryRun?: boolean;
} {
  return flags["dry-run"] === true ? { dryRun: true } : {};
}

function writeJson(runtime: CliRuntime, value: unknown): void {
  runtime.stdout(JSON.stringify(value, null, 2));
}

function usage(): string {
  return [
    "Usage:",
    "  ovb read --path <note.md>",
    "  ovb capture --content <text> [--title <title>] [--dry-run]",
    "  ovb create --path <note.md> --title <title> [--body <markdown>] [--dry-run]",
    "  ovb append --path <note.md> --content <markdown> [--heading <heading>] [--dry-run]",
    "  ovb search --query <text> [--folder <folder>]",
    "  ovb folder:create --path <folder> [--dry-run]",
  ].join("\n");
}
