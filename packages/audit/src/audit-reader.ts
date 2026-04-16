import { readFile } from "node:fs/promises";
import { resolveVaultTarget } from "@obsidian-vault-bridge/security";
import type { AuditEvent } from "@obsidian-vault-bridge/shared-types";

export interface ReadAuditEventsOptions {
  vaultRootPath: string;
  auditPath?: string;
}

export async function readAuditEvents(
  options: ReadAuditEventsOptions,
): Promise<AuditEvent[]> {
  try {
    const target = await resolveVaultTarget(
      options.vaultRootPath,
      options.auditPath ?? "System/audit.log.jsonl",
      {
        kind: "file",
        allowedExtensions: [".jsonl"],
      },
    );
    const raw = await readFile(target.absolutePath, "utf8");

    return raw
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => JSON.parse(line) as AuditEvent);
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
