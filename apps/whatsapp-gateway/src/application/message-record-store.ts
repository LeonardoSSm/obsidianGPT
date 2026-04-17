import type {
  InboundMediaReference,
  ParsedWhatsAppCommand,
} from "../domain/types.js";

export type MessageProcessingStatus =
  | "processed"
  | "rejected"
  | "failed"
  | "duplicate";

export interface ProcessedMessageRecord {
  id: string;
  sender: string;
  receivedAt: string;
  processedAt: string;
  textPreview: string;
  commandKind: ParsedWhatsAppCommand["kind"] | "media";
  status: MessageProcessingStatus;
  responseText: string;
  error?: string;
  media?: InboundMediaReference;
}

export interface MessageRecordStore {
  has(id: string): Promise<boolean>;
  record(record: ProcessedMessageRecord): Promise<void>;
  recent(limit?: number): Promise<ProcessedMessageRecord[]>;
}

export class NoopMessageRecordStore implements MessageRecordStore {
  async has(): Promise<boolean> {
    return false;
  }

  async record(): Promise<void> {
    return Promise.resolve();
  }

  async recent(): Promise<ProcessedMessageRecord[]> {
    return [];
  }
}
