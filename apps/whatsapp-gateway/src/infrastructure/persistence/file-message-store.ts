import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  MessageRecordStore,
  ProcessedMessageRecord,
} from "../../application/message-record-store.js";

export interface FileMessageRecordStoreOptions {
  filePath: string;
  maxRecords?: number;
}

interface MessageState {
  records: ProcessedMessageRecord[];
}

export class FileMessageRecordStore implements MessageRecordStore {
  private readonly filePath: string;
  private readonly maxRecords: number;

  constructor(options: FileMessageRecordStoreOptions) {
    this.filePath = options.filePath;
    this.maxRecords = options.maxRecords ?? 500;
  }

  async has(id: string): Promise<boolean> {
    return (await this.readState()).records.some((record) => record.id === id);
  }

  async record(record: ProcessedMessageRecord): Promise<void> {
    const state = await this.readState();
    const withoutExisting = state.records.filter(
      (candidate) => candidate.id !== record.id,
    );
    const next = [record, ...withoutExisting].slice(0, this.maxRecords);
    await this.writeState({ records: next });
  }

  async recent(limit = 20): Promise<ProcessedMessageRecord[]> {
    return (await this.readState()).records.slice(0, limit);
  }

  private async readState(): Promise<MessageState> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;

      if (!isMessageState(parsed)) {
        throw new Error("Invalid WhatsApp message store file");
      }

      return parsed;
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        return { records: [] };
      }

      throw error;
    }
  }

  private async writeState(state: MessageState): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await rename(tempPath, this.filePath);
  }
}

function isMessageState(value: unknown): value is MessageState {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Array.isArray((value as MessageState).records)
  );
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
