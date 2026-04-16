import type { FrontmatterValue } from "@obsidian-vault-bridge/shared-types";

export interface SearchDocument {
  path: string;
  frontmatter: Record<string, FrontmatterValue>;
  body: string;
}

export interface SearchNotesInput {
  documents: SearchDocument[];
  query: string;
  folder?: string;
  limit?: number;
}

export interface SearchResult {
  path: string;
  title?: string;
  score: number;
  excerpt: string;
}

export function searchNotes(input: SearchNotesInput): SearchResult[] {
  const queryTokens = tokenize(input.query);
  const limit = input.limit ?? 20;

  if (queryTokens.length === 0) {
    return [];
  }

  return input.documents
    .filter((document) => isInsideFolder(document.path, input.folder))
    .map((document) => scoreDocument(document, queryTokens))
    .filter((result) => result.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score || left.path.localeCompare(right.path),
    )
    .slice(0, limit);
}

function scoreDocument(
  document: SearchDocument,
  queryTokens: string[],
): SearchResult {
  const title = stringValue(document.frontmatter.title);
  const tags = arrayValue(document.frontmatter.tags).join(" ");
  const headings = extractHeadings(document.body).join(" ");
  const filename = document.path.split("/").at(-1) ?? document.path;

  let score = 0;
  score += scoreField(filename, queryTokens, 8);
  score += scoreField(title, queryTokens, 7);
  score += scoreField(tags, queryTokens, 5);
  score += scoreField(headings, queryTokens, 4);
  score += scoreField(document.body, queryTokens, 1);

  return {
    path: document.path,
    ...(title.length > 0 ? { title } : {}),
    score,
    excerpt: buildExcerpt(document.body, queryTokens),
  };
}

function scoreField(
  value: string,
  queryTokens: string[],
  weight: number,
): number {
  const fieldTokens = tokenize(value);
  if (fieldTokens.length === 0) {
    return 0;
  }

  const counts = new Map<string, number>();
  for (const token of fieldTokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return queryTokens.reduce((score, token) => {
    const count = counts.get(token) ?? 0;
    return score + count * weight;
  }, 0);
}

function tokenize(value: string): string[] {
  return [...value.toLocaleLowerCase("en-US").matchAll(/[\p{L}\p{N}]+/gu)].map(
    (match) => match[0],
  );
}

function extractHeadings(markdown: string): string[] {
  return markdown
    .split("\n")
    .map((line) => /^(#{1,6})\s+(.+?)\s*#*\s*$/u.exec(line)?.[2])
    .filter((heading): heading is string => heading !== undefined);
}

function buildExcerpt(markdown: string, queryTokens: string[]): string {
  const plain = markdown
    .replace(/^#{1,6}\s+/gmu, "")
    .replace(/\[\[([^\]]+)\]\]/gu, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/gu, "$1")
    .replace(/[*_`>#-]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();

  if (plain.length <= 180) {
    return plain;
  }

  const lower = plain.toLocaleLowerCase("en-US");
  const firstMatch = queryTokens
    .map((token) => lower.indexOf(token))
    .filter((index) => index >= 0)
    .sort((left, right) => left - right)[0];
  const start = Math.max(0, (firstMatch ?? 0) - 60);
  const excerpt = plain.slice(start, start + 180).trim();

  return `${start > 0 ? "... " : ""}${excerpt}${start + 180 < plain.length ? " ..." : ""}`;
}

function isInsideFolder(path: string, folder: string | undefined): boolean {
  if (folder === undefined || folder.trim().length === 0) {
    return true;
  }

  const normalized = folder.replace(/\\/g, "/").replace(/\/+$/u, "");
  return path === normalized || path.startsWith(`${normalized}/`);
}

function stringValue(value: FrontmatterValue | undefined): string {
  return typeof value === "string" ? value : "";
}

function arrayValue(value: FrontmatterValue | undefined): string[] {
  return Array.isArray(value) ? value : [];
}
