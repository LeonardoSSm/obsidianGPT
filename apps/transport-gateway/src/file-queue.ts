import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { TransportMessage } from "./types.js";

export type TransportJobStatus = "pending" | "processing" | "done" | "failed";

export interface TransportJob {
  id: string;
  status: TransportJobStatus;
  message: TransportMessage;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  lastError?: string;
}

export interface FileTransportQueueOptions {
  filePath: string;
  clock?: () => Date;
}

interface QueueState {
  jobs: TransportJob[];
}

export class FileTransportQueue {
  private readonly filePath: string;
  private readonly clock: () => Date;

  constructor(options: FileTransportQueueOptions) {
    this.filePath = options.filePath;
    this.clock = options.clock ?? (() => new Date());
  }

  async enqueue(message: TransportMessage): Promise<TransportJob> {
    const state = await this.readState();
    const existing = state.jobs.find((job) => job.id === message.id);
    if (existing !== undefined) {
      return existing;
    }

    const timestamp = this.clock().toISOString();
    const job: TransportJob = {
      id: message.id,
      status: "pending",
      message,
      attempts: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    state.jobs.push(job);
    await this.writeState(state);
    return job;
  }

  async nextPending(): Promise<TransportJob | undefined> {
    const state = await this.readState();
    const job = state.jobs.find((candidate) => candidate.status === "pending");
    if (job === undefined) {
      return undefined;
    }

    job.status = "processing";
    job.attempts += 1;
    job.updatedAt = this.clock().toISOString();
    await this.writeState(state);
    return job;
  }

  async complete(id: string): Promise<TransportJob> {
    return this.updateJob(id, (job) => {
      job.status = "done";
      job.updatedAt = this.clock().toISOString();
      delete job.lastError;
    });
  }

  async fail(id: string, error: unknown): Promise<TransportJob> {
    return this.updateJob(id, (job) => {
      job.status = "failed";
      job.updatedAt = this.clock().toISOString();
      job.lastError = error instanceof Error ? error.message : String(error);
    });
  }

  async list(): Promise<TransportJob[]> {
    return (await this.readState()).jobs;
  }

  private async updateJob(
    id: string,
    update: (job: TransportJob) => void,
  ): Promise<TransportJob> {
    const state = await this.readState();
    const job = state.jobs.find((candidate) => candidate.id === id);
    if (job === undefined) {
      throw new Error(`Transport job not found: ${id}`);
    }

    update(job);
    await this.writeState(state);
    return job;
  }

  private async readState(): Promise<QueueState> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;

      if (!isQueueState(parsed)) {
        throw new Error("Transport queue file has an invalid shape");
      }

      return parsed;
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        return {
          jobs: [],
        };
      }

      throw error;
    }
  }

  private async writeState(state: QueueState): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await rename(tempPath, this.filePath);
  }
}

function isQueueState(value: unknown): value is QueueState {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Array.isArray((value as QueueState).jobs)
  );
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
