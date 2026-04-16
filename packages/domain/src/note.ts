import type {
  NoteFrontmatter,
  NoteStatus,
  NoteType,
  OperationSource,
} from "@obsidian-vault-bridge/shared-types";
import { VaultOperationError } from "./errors.js";

export interface BuildFrontmatterInput {
  id: string;
  title: string;
  type?: NoteType;
  status?: NoteStatus;
  tags?: string[];
  source: OperationSource;
  timestamp: string;
  extra?: Record<string, unknown>;
}

export function normalizeNoteTitle(title: string): string {
  const normalized = title.trim().replace(/\s+/g, " ");

  if (normalized.length === 0) {
    throw new VaultOperationError("Note title cannot be empty");
  }

  if (/[<>:"|?*\u0000-\u001F]/u.test(normalized)) {
    throw new VaultOperationError(
      "Note title contains invalid filename characters",
      {
        title,
      },
    );
  }

  return normalized;
}

export function buildDefaultFrontmatter(
  input: BuildFrontmatterInput,
): NoteFrontmatter {
  const title = normalizeNoteTitle(input.title);
  const tags = input.tags ?? [];
  const extra = sanitizeExtraFrontmatter(input.extra ?? {});

  return {
    id: input.id,
    title,
    type: input.type ?? "note",
    status: input.status ?? "active",
    tags,
    created_at: input.timestamp,
    updated_at: input.timestamp,
    source: input.source,
    ...extra,
  };
}

function sanitizeExtraFrontmatter(
  extra: Record<string, unknown>,
): Record<string, string | number | boolean | null | string[]> {
  const output: Record<string, string | number | boolean | null | string[]> =
    {};

  for (const [key, value] of Object.entries(extra)) {
    if (!/^[A-Za-z0-9_-]+$/u.test(key)) {
      throw new VaultOperationError(
        "Frontmatter key contains invalid characters",
        {
          key,
        },
      );
    }

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean" ||
      value === null
    ) {
      output[key] = value;
      continue;
    }

    if (
      Array.isArray(value) &&
      value.every((item) => typeof item === "string")
    ) {
      output[key] = value;
      continue;
    }

    throw new VaultOperationError("Unsupported frontmatter value", { key });
  }

  return output;
}
