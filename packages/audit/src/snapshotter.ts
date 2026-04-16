import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { OperationSource } from "@obsidian-vault-bridge/shared-types";

const execFileAsync = promisify(execFile);

export interface SnapshotContext {
  operationId: string;
  source: OperationSource;
  command: string;
  affectedFiles: string[];
}

export interface Snapshotter {
  snapshot(context: SnapshotContext): Promise<void>;
}

export class NoopSnapshotter implements Snapshotter {
  async snapshot(): Promise<void> {
    return Promise.resolve();
  }
}

export interface GitSnapshotterOptions {
  vaultRootPath: string;
  enabled?: boolean;
}

export class GitSnapshotter implements Snapshotter {
  private readonly vaultRootPath: string;
  private readonly enabled: boolean;

  constructor(options: GitSnapshotterOptions) {
    this.vaultRootPath = options.vaultRootPath;
    this.enabled = options.enabled ?? false;
  }

  async snapshot(context: SnapshotContext): Promise<void> {
    if (!this.enabled) {
      return;
    }

    if (!(await isGitRepository(this.vaultRootPath))) {
      return;
    }

    await execFileAsync("git", ["-C", this.vaultRootPath, "add", "-A"]);
    await execFileAsync("git", [
      "-C",
      this.vaultRootPath,
      "commit",
      "-m",
      `snapshot: ${context.command} ${context.operationId}`,
    ]);
  }
}

async function isGitRepository(path: string): Promise<boolean> {
  try {
    await execFileAsync("git", [
      "-C",
      path,
      "rev-parse",
      "--is-inside-work-tree",
    ]);
    return true;
  } catch {
    return false;
  }
}
