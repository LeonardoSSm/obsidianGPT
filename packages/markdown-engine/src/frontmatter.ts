import type {
  FrontmatterValue,
  ParsedMarkdownNote,
} from "@obsidian-vault-bridge/shared-types";
import { MarkdownFormatError } from "@obsidian-vault-bridge/domain";

export function parseMarkdownNote(content: string): ParsedMarkdownNote {
  const normalized = content.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  if (lines[0] !== "---") {
    return {
      frontmatter: {},
      body: content,
      raw: content,
    };
  }

  const closingIndex = lines.findIndex(
    (line, index) => index > 0 && line === "---",
  );
  if (closingIndex === -1) {
    throw new MarkdownFormatError(
      "Frontmatter block is missing closing delimiter",
    );
  }

  const frontmatter = parseFrontmatterLines(lines.slice(1, closingIndex));
  const body = lines.slice(closingIndex + 1).join("\n");

  return {
    frontmatter,
    body,
    raw: content,
  };
}

export function renderMarkdownNote(
  frontmatter: Record<string, FrontmatterValue>,
  body: string,
): string {
  const renderedFrontmatter = renderFrontmatter(frontmatter);
  const normalizedBody = body.replace(/\r\n/g, "\n").replace(/^\n+/u, "");

  return `---\n${renderedFrontmatter}---\n\n${normalizedBody}`;
}

export function renderFrontmatter(
  frontmatter: Record<string, FrontmatterValue>,
): string {
  return Object.entries(frontmatter)
    .map(([key, value]) => renderFrontmatterEntry(key, value))
    .join("");
}

function parseFrontmatterLines(
  lines: string[],
): Record<string, FrontmatterValue> {
  const output: Record<string, FrontmatterValue> = {};
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";

    if (line.trim().length === 0 || line.trimStart().startsWith("#")) {
      index += 1;
      continue;
    }

    const match = /^([A-Za-z0-9_-]+):(?:\s*(.*))?$/u.exec(line);
    if (match === null) {
      throw new MarkdownFormatError("Unsupported frontmatter line", { line });
    }

    const key = match[1];
    const rawValue = match[2] ?? "";
    if (key === undefined) {
      throw new MarkdownFormatError("Frontmatter key is missing", { line });
    }

    if (rawValue.length > 0) {
      output[key] = parseScalar(rawValue);
      index += 1;
      continue;
    }

    const list: string[] = [];
    let cursor = index + 1;
    while (cursor < lines.length) {
      const listMatch = /^\s+-\s*(.*)$/u.exec(lines[cursor] ?? "");
      if (listMatch === null) {
        break;
      }

      list.push(unquote(listMatch[1] ?? ""));
      cursor += 1;
    }

    output[key] = list.length > 0 ? list : "";
    index = cursor;
  }

  return output;
}

function parseScalar(rawValue: string): string | number | boolean | null {
  const value = rawValue.trim();

  if (value === "null") {
    return null;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  if (/^-?\d+(?:\.\d+)?$/u.test(value)) {
    return Number(value);
  }

  return unquote(value);
}

function renderFrontmatterEntry(key: string, value: FrontmatterValue): string {
  if (!/^[A-Za-z0-9_-]+$/u.test(key)) {
    throw new MarkdownFormatError(
      "Frontmatter key contains invalid characters",
      {
        key,
      },
    );
  }

  if (Array.isArray(value)) {
    const items = value.map((item) => `  - ${formatScalar(item)}\n`).join("");
    return `${key}:\n${items}`;
  }

  return `${key}: ${formatScalar(value)}\n`;
}

function formatScalar(value: string | number | boolean | null): string {
  if (value === null) {
    return "null";
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (value.length === 0 || /[:#\n\r]|^\s|\s$/u.test(value)) {
    return JSON.stringify(value);
  }

  return value;
}

function unquote(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}
