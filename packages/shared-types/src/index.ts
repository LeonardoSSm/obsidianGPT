export type NoteType =
  | "note"
  | "daily"
  | "project"
  | "summary"
  | "capture"
  | "reference"
  | "index";

export type NoteStatus = "active" | "archived" | "draft";

export type OperationSource =
  | "manual"
  | "chatgpt"
  | "plugin"
  | "transport"
  | "system";

export type FrontmatterScalar = string | number | boolean | null;
export type FrontmatterValue = FrontmatterScalar | string[];

export interface NoteFrontmatter {
  id: string;
  title: string;
  type: NoteType;
  status: NoteStatus;
  tags: string[];
  created_at: string;
  updated_at: string;
  source: OperationSource;
  [key: string]: FrontmatterValue;
}

export interface ParsedMarkdownNote {
  frontmatter: Record<string, FrontmatterValue>;
  body: string;
  raw: string;
}

export type DiffChangeType =
  | "create"
  | "update"
  | "read"
  | "mkdir"
  | "move"
  | "audit";

export type SectionUpdateMode = "replace" | "append" | "prepend";

export interface DiffSummary {
  path: string;
  changeType: DiffChangeType;
  beforeHash?: string;
  afterHash?: string;
  preview?: string;
}

export interface OperationEnvelope<TResult> {
  success: boolean;
  operationId: string;
  dryRun: boolean;
  affectedFiles: string[];
  diffSummary: DiffSummary[];
  warnings: string[];
  confirmation?: OperationConfirmation;
  result: TResult;
}

export interface OperationConfirmation {
  required: boolean;
  reason: string;
  token?: string;
  affectedCount?: number;
}

export interface AuditEvent {
  operationId: string;
  timestamp: string;
  source: OperationSource;
  command: string;
  affectedFiles: string[];
  diffSummary: DiffSummary[];
  result: "success" | "failure" | "dry-run";
  error?: string;
}
