import type { SectionUpdateMode } from "@obsidian-vault-bridge/shared-types";

export interface UpdateMarkdownSectionInput {
  markdown: string;
  heading: string;
  mode: SectionUpdateMode;
  content: string;
  defaultLevel?: number;
}

export interface UpdateMarkdownSectionResult {
  markdown: string;
  found: boolean;
}

interface HeadingMatch {
  index: number;
  level: number;
  text: string;
}

export function appendMarkdown(markdown: string, content: string): string {
  const base = trimTrailingBlankLines(markdown.replace(/\r\n/g, "\n"));
  const block = normalizeBlock(content);

  if (base.length === 0) {
    return `${block}\n`;
  }

  return `${base}\n\n${block}\n`;
}

export function updateMarkdownSection(
  input: UpdateMarkdownSectionInput,
): UpdateMarkdownSectionResult {
  const markdown = input.markdown.replace(/\r\n/g, "\n");
  const lines = markdown.split("\n");
  const target = normalizeHeadingText(input.heading);
  const heading = findHeading(lines, target);
  const blockLines = normalizeBlock(input.content).split("\n");

  if (heading === undefined) {
    const level = input.defaultLevel ?? 2;
    const created = appendMarkdown(
      markdown,
      `${"#".repeat(level)} ${input.heading}\n\n${blockLines.join("\n")}`,
    );

    return {
      markdown: created,
      found: false,
    };
  }

  const sectionEnd = findSectionEnd(lines, heading);
  const before = lines.slice(0, heading.index + 1);
  const current = trimOuterBlankLines(
    lines.slice(heading.index + 1, sectionEnd),
  );
  const after = lines.slice(sectionEnd);
  const nextContent = buildSectionContent(current, blockLines, input.mode);
  const nextLines = [...before, "", ...nextContent, "", ...after];

  return {
    markdown: trimTrailingBlankLines(nextLines.join("\n")) + "\n",
    found: true,
  };
}

function buildSectionContent(
  current: string[],
  block: string[],
  mode: SectionUpdateMode,
): string[] {
  if (mode === "replace") {
    return block;
  }

  if (mode === "prepend") {
    return current.length > 0 ? [...block, "", ...current] : block;
  }

  return current.length > 0 ? [...current, "", ...block] : block;
}

function findHeading(
  lines: string[],
  target: string,
): HeadingMatch | undefined {
  for (const [index, line] of lines.entries()) {
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/u.exec(line);

    if (match === null) {
      continue;
    }

    const hashes = match[1];
    const text = match[2];
    if (hashes === undefined || text === undefined) {
      continue;
    }

    if (normalizeHeadingText(text) === target) {
      return {
        index,
        level: hashes.length,
        text,
      };
    }
  }

  return undefined;
}

function findSectionEnd(lines: string[], heading: HeadingMatch): number {
  for (let index = heading.index + 1; index < lines.length; index += 1) {
    const match = /^(#{1,6})\s+/u.exec(lines[index] ?? "");

    if (match !== null && (match[1]?.length ?? 0) <= heading.level) {
      return index;
    }
  }

  return lines.length;
}

function normalizeHeadingText(heading: string): string {
  return heading
    .replace(/^#{1,6}\s+/u, "")
    .replace(/\s*#*\s*$/u, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en-US");
}

function normalizeBlock(content: string): string {
  return trimTrailingBlankLines(content.replace(/\r\n/g, "\n")).replace(
    /^\n+/u,
    "",
  );
}

function trimOuterBlankLines(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;

  while (start < end && (lines[start] ?? "").trim().length === 0) {
    start += 1;
  }

  while (end > start && (lines[end - 1] ?? "").trim().length === 0) {
    end -= 1;
  }

  return lines.slice(start, end);
}

function trimTrailingBlankLines(markdown: string): string {
  return markdown.replace(/\n+$/u, "");
}
