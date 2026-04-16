import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { resolveVaultTarget } from "@obsidian-vault-bridge/security";
import type { AuditEvent } from "@obsidian-vault-bridge/shared-types";

export interface AuditLogger {
  record(event: AuditEvent): Promise<void>;
}

export class NoopAuditLogger implements AuditLogger {
  async record(): Promise<void> {
    return Promise.resolve();
  }
}

export interface FileAuditLoggerOptions {
  vaultRootPath: string;
  auditPath?: string;
}

export class FileAuditLogger implements AuditLogger {
  private readonly vaultRootPath: string;
  private readonly auditPath: string;

  constructor(options: FileAuditLoggerOptions) {
    this.vaultRootPath = options.vaultRootPath;
    this.auditPath = options.auditPath ?? "System/audit.log.jsonl";
  }

  async record(event: AuditEvent): Promise<void> {
    const target = await resolveVaultTarget(
      this.vaultRootPath,
      this.auditPath,
      {
        kind: "file",
        allowedExtensions: [".jsonl"],
      },
    );

    await mkdir(path.dirname(target.absolutePath), { recursive: true });
    await appendFile(target.absolutePath, `${JSON.stringify(event)}\n`, "utf8");
  }
}
