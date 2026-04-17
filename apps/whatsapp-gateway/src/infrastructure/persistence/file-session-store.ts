import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { SessionStatus } from "../../domain/types.js";

export interface SessionState {
  status: SessionStatus;
  qrCode: string | null;
  updatedAt: string;
  lastError?: string;
}

export interface FileSessionStoreOptions {
  filePath: string;
  clock?: () => Date;
}

export class FileSessionStore {
  private readonly filePath: string;
  private readonly clock: () => Date;

  constructor(options: FileSessionStoreOptions) {
    this.filePath = options.filePath;
    this.clock = options.clock ?? (() => new Date());
  }

  async get(): Promise<SessionState> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (isSessionState(parsed)) {
        return parsed;
      }

      throw new Error("Invalid WhatsApp session state file");
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        return this.defaultState();
      }

      throw error;
    }
  }

  async set(update: Partial<SessionState>): Promise<SessionState> {
    const next: SessionState = {
      ...(await this.get()),
      ...update,
      updatedAt: this.clock().toISOString(),
    };

    await mkdir(path.dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    await rename(tempPath, this.filePath);
    return next;
  }

  private defaultState(): SessionState {
    return {
      status: "idle",
      qrCode: null,
      updatedAt: this.clock().toISOString(),
    };
  }
}

function isSessionState(value: unknown): value is SessionState {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const candidate = value as SessionState;
  return (
    typeof candidate.status === "string" &&
    (typeof candidate.qrCode === "string" || candidate.qrCode === null) &&
    typeof candidate.updatedAt === "string"
  );
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
