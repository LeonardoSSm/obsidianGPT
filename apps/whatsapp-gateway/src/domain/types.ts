export type SessionStatus =
  | "idle"
  | "starting"
  | "qr_pending"
  | "authenticated"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "failed";

export interface IncomingMessage {
  id: string;
  sender: string;
  text: string;
  receivedAt: string;
  media?: InboundMediaReference;
}

export interface InboundMediaReference {
  kind: "image" | "audio" | "document" | "video" | "unknown";
  mimeType?: string;
  fileName?: string;
  sizeBytes?: number;
}

export interface OutgoingMessage {
  recipient: string;
  text: string;
}

export interface SendTextInput {
  recipient: string;
  text: string;
}

export interface SendMediaInput {
  recipient: string;
  mediaPath: string;
  caption?: string;
}

export interface SendMessageResult {
  id?: string;
  sent: boolean;
}

export interface ConnectionEvent {
  status: SessionStatus;
  reason?: string;
  qrCode?: string;
}

export interface WhatsAppEnginePort {
  start(): Promise<void>;
  stop(): Promise<void>;
  restart(): Promise<void>;
  getSessionStatus(): Promise<SessionStatus>;
  getQrCode(): Promise<string | null>;
  sendText(input: SendTextInput): Promise<SendMessageResult>;
  sendMedia(input: SendMediaInput): Promise<SendMessageResult>;
  onMessage(handler: (message: IncomingMessage) => Promise<void>): void;
  onConnectionUpdate(handler: (event: ConnectionEvent) => Promise<void>): void;
}

export interface CoreBridgePort {
  captureText(input: CaptureTextInput): Promise<CoreCommandResult>;
  captureMedia(input: CaptureMediaInput): Promise<CoreCommandResult>;
  searchNotes(input: SearchNotesInput): Promise<CoreCommandResult>;
  summarize(input: SummarizeInput): Promise<CoreCommandResult>;
  createNote(input: CreateNoteInput): Promise<CoreCommandResult>;
  appendToNote(input: AppendToNoteInput): Promise<CoreCommandResult>;
}

export interface CaptureTextInput {
  content: string;
  sender: string;
  messageId: string;
}

export interface CaptureMediaInput {
  sender: string;
  messageId: string;
  caption?: string;
  media: InboundMediaReference;
}

export interface SearchNotesInput {
  query: string;
  sender: string;
}

export interface SummarizeInput {
  path: string;
  sender: string;
}

export interface CreateNoteInput {
  title: string;
  sender: string;
}

export interface AppendToNoteInput {
  path: string;
  content: string;
  sender: string;
}

export interface CoreCommandResult {
  ok: boolean;
  message: string;
  details?: unknown;
}

export type ParsedWhatsAppCommand =
  | {
      kind: "ping";
    }
  | {
      kind: "help";
    }
  | {
      kind: "status";
    }
  | {
      kind: "capture";
      content: string;
    }
  | {
      kind: "search";
      query: string;
    }
  | {
      kind: "summarize";
      path: string;
    }
  | {
      kind: "create-note";
      title: string;
    }
  | {
      kind: "append";
      path: string;
      content: string;
    }
  | {
      kind: "free-text";
      content: string;
    }
  | {
      kind: "unknown";
      reason: string;
    };
