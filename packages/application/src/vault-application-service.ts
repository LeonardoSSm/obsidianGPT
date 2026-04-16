import { randomUUID } from "node:crypto";
import type {
  OperationEnvelope,
  NoteType,
  OperationSource,
  SectionUpdateMode,
} from "@obsidian-vault-bridge/shared-types";
import {
  searchNotes,
  type SearchResult,
} from "@obsidian-vault-bridge/search-index";
import {
  renderTemplate,
  type TemplateVariables,
} from "@obsidian-vault-bridge/template-engine";
import type {
  AppendToNoteInput,
  CreateFolderInput,
  CreateMarkdownNoteInput,
  MoveNoteToTrashInput,
  UpdateNoteSectionInput,
  VaultFileSystem,
} from "@obsidian-vault-bridge/vault-fs";

export interface VaultApplicationServiceOptions {
  vault: VaultFileSystem;
  clock?: () => Date;
  idFactory?: () => string;
  summarizationProvider?: SummarizationProvider;
}

export interface CaptureInboxInput {
  content: string;
  source: OperationSource;
  title?: string;
  dryRun?: boolean;
}

export interface CreateNoteInput {
  path: string;
  title: string;
  source: OperationSource;
  type?: NoteType;
  body?: string;
  tags?: string[];
  dryRun?: boolean;
}

export interface CreateNoteFromTemplateInput {
  folder: string;
  title: string;
  source: OperationSource;
  type?: NoteType;
  template: string;
  variables?: TemplateVariables;
  tags?: string[];
  dryRun?: boolean;
}

export interface CreateDailyNoteInput {
  date?: string;
  source: OperationSource;
  dryRun?: boolean;
}

export interface AppendNoteInput {
  path: string;
  content: string;
  source: OperationSource;
  heading?: string;
  dryRun?: boolean;
}

export interface UpdateSectionInput {
  path: string;
  heading: string;
  mode: SectionUpdateMode;
  content: string;
  source: OperationSource;
  dryRun?: boolean;
}

export interface MoveNoteToTrashApplicationInput {
  path: string;
  source: OperationSource;
  dryRun?: boolean;
  confirmationToken?: string;
}

export interface SearchVaultInput {
  query: string;
  folder?: string;
  limit?: number;
}

export interface SuggestLinksInput {
  path: string;
  limit?: number;
}

export interface SuggestedLink {
  path: string;
  title?: string;
  score: number;
  reason: string;
}

export interface LinkNoteInput {
  sourcePath: string;
  targetPath: string;
  source: OperationSource;
  heading?: string;
  dryRun?: boolean;
}

export interface LinkNoteResult {
  path: string;
  wikilink: string;
  alreadyLinked: boolean;
}

export interface SummaryOptions {
  maxSentences?: number;
}

export interface SummaryResult {
  title: string;
  summary: string;
}

export interface SummarizationProvider {
  summarize(input: string, options?: SummaryOptions): Promise<SummaryResult>;
}

export interface SummarizeNoteInput {
  path: string;
  source: OperationSource;
  targetFolder?: string;
  dryRun?: boolean;
  options?: SummaryOptions;
}

export class VaultApplicationService {
  private readonly vault: VaultFileSystem;
  private readonly clock: () => Date;
  private readonly idFactory: () => string;
  private readonly summarizationProvider: SummarizationProvider;

  constructor(options: VaultApplicationServiceOptions) {
    this.vault = options.vault;
    this.clock = options.clock ?? (() => new Date());
    this.idFactory = options.idFactory ?? randomUUID;
    this.summarizationProvider =
      options.summarizationProvider ?? new ExtractiveSummarizationProvider();
  }

  readNote(path: string) {
    return this.vault.readNote(path);
  }

  createNote(input: CreateNoteInput) {
    return this.vault.createMarkdownNote(toCreateMarkdownNoteInput(input));
  }

  async createNoteFromTemplate(input: CreateNoteFromTemplateInput) {
    const templatePath = normalizeTemplatePath(input.template);
    const templateNote = await this.vault.readNote(templatePath);
    const rendered = renderTemplate({
      template: templateNote.body,
      variables: input.variables ?? {},
    });

    return this.vault.createMarkdownNote({
      path: `${normalizeFolderPath(input.folder)}/${normalizeNoteFilename(input.title)}.md`,
      title: input.title,
      source: input.source,
      ...(input.type !== undefined ? { type: input.type } : {}),
      body: rendered.content,
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      frontmatter: {
        template: templatePath,
      },
      ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
    });
  }

  async createDailyNote(input: CreateDailyNoteInput) {
    const date = input.date ?? formatDate(this.clock());

    return this.createNoteFromTemplate({
      folder: "Daily",
      title: date,
      type: "daily",
      template: "daily-default",
      variables: {
        date,
      },
      source: input.source,
      tags: ["daily"],
      ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
    });
  }

  createFolder(input: CreateFolderInput) {
    return this.vault.createFolder(input);
  }

  appendToNote(input: AppendNoteInput) {
    return this.vault.appendToNote(toAppendToNoteInput(input));
  }

  updateNoteSection(input: UpdateSectionInput) {
    return this.vault.updateNoteSection(toUpdateNoteSectionInput(input));
  }

  moveNoteToTrash(input: MoveNoteToTrashApplicationInput) {
    return this.vault.moveNoteToTrash(toMoveNoteToTrashInput(input));
  }

  captureInbox(input: CaptureInboxInput) {
    const capturedAt = this.clock();
    const stamp = formatInboxTimestamp(capturedAt);
    const title = input.title?.trim() || `Capture ${stamp}`;

    return this.vault.createMarkdownNote({
      path: `Inbox/${stamp}.md`,
      title,
      type: "capture",
      source: input.source,
      body: `## Resumo\n\n${input.content.trim()}\n`,
      tags: ["inbox"],
      ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
    });
  }

  async searchVault(input: SearchVaultInput): Promise<SearchResult[]> {
    const notes = await this.vault.listMarkdownNotes(
      input.folder !== undefined ? { folder: input.folder } : {},
    );

    return searchNotes({
      documents: notes.map((note) => ({
        path: note.path,
        frontmatter: note.frontmatter,
        body: note.body,
      })),
      query: input.query,
      ...(input.folder !== undefined ? { folder: input.folder } : {}),
      ...(input.limit !== undefined ? { limit: input.limit } : {}),
    });
  }

  async suggestLinks(input: SuggestLinksInput): Promise<SuggestedLink[]> {
    const source = await this.vault.readNote(input.path);
    const title = stringFrontmatter(source.frontmatter.title);
    const tags = Array.isArray(source.frontmatter.tags)
      ? source.frontmatter.tags.join(" ")
      : "";
    const query = [title, tags, extractImportantWords(source.body).join(" ")]
      .join(" ")
      .trim();

    if (query.length === 0) {
      return [];
    }

    const notes = await this.vault.listMarkdownNotes();
    const results = searchNotes({
      documents: notes
        .filter((note) => note.path !== source.path)
        .map((note) => ({
          path: note.path,
          frontmatter: note.frontmatter,
          body: note.body,
        })),
      query,
      limit: input.limit ?? 10,
    });

    return results.map((result) => ({
      path: result.path,
      ...(result.title !== undefined ? { title: result.title } : {}),
      score: result.score,
      reason: result.excerpt,
    }));
  }

  async linkNote(
    input: LinkNoteInput,
  ): Promise<OperationEnvelope<LinkNoteResult>> {
    const heading = input.heading ?? "Links";
    const [sourceNote] = await Promise.all([
      this.vault.readNote(input.sourcePath),
      this.vault.readNote(input.targetPath),
    ]);
    const wikilink = buildWikilink(input.targetPath);

    if (sourceNote.body.includes(wikilink)) {
      return {
        success: true,
        operationId: this.idFactory(),
        dryRun: input.dryRun ?? false,
        affectedFiles: [],
        diffSummary: [],
        warnings: ["Link already exists"],
        result: {
          path: sourceNote.path,
          wikilink,
          alreadyLinked: true,
        },
      };
    }

    const update = await this.vault.updateNoteSection({
      path: input.sourcePath,
      heading,
      mode: "append",
      content: `- ${wikilink}`,
      source: input.source,
      ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
    });

    return {
      ...update,
      result: {
        path: sourceNote.path,
        wikilink,
        alreadyLinked: false,
      },
    };
  }

  async summarizeNote(input: SummarizeNoteInput) {
    const note = await this.vault.readNote(input.path);
    const title =
      stringFrontmatter(note.frontmatter.title) || noteTitleFromPath(note.path);
    const summary = await this.summarizationProvider.summarize(
      note.body,
      input.options,
    );
    const targetFolder = input.targetFolder ?? "Knowledge/Summaries";
    const targetTitle = `${title} Summary`;
    const targetPath = `${normalizeFolderPath(targetFolder)}/${normalizeNoteFilename(
      targetTitle,
    )}.md`;

    return this.vault.createMarkdownNote({
      path: targetPath,
      title: targetTitle,
      type: "summary",
      source: input.source,
      tags: ["summary"],
      frontmatter: {
        source_note: note.path,
      },
      body: `## Resumo\n\n${summary.summary}\n\n## Links\n\n- ${buildWikilink(note.path)}\n`,
      ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
    });
  }
}

export class ExtractiveSummarizationProvider implements SummarizationProvider {
  async summarize(
    input: string,
    options: SummaryOptions = {},
  ): Promise<SummaryResult> {
    const maxSentences = options.maxSentences ?? 3;
    const plain = stripMarkdown(input);
    const sentences = plain
      .split(/(?<=[.!?])\s+/u)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 0)
      .slice(0, maxSentences);

    return {
      title: "Extractive summary",
      summary: sentences.length > 0 ? sentences.join(" ") : plain.slice(0, 500),
    };
  }
}

function toCreateMarkdownNoteInput(
  input: CreateNoteInput,
): CreateMarkdownNoteInput {
  return {
    path: input.path,
    title: input.title,
    source: input.source,
    ...(input.type !== undefined ? { type: input.type } : {}),
    ...(input.body !== undefined ? { body: input.body } : {}),
    ...(input.tags !== undefined ? { tags: input.tags } : {}),
    ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
  };
}

function toAppendToNoteInput(input: AppendNoteInput): AppendToNoteInput {
  return {
    path: input.path,
    content: input.content,
    source: input.source,
    ...(input.heading !== undefined ? { heading: input.heading } : {}),
    ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
  };
}

function toUpdateNoteSectionInput(
  input: UpdateSectionInput,
): UpdateNoteSectionInput {
  return {
    path: input.path,
    heading: input.heading,
    mode: input.mode,
    content: input.content,
    source: input.source,
    ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
  };
}

function toMoveNoteToTrashInput(
  input: MoveNoteToTrashApplicationInput,
): MoveNoteToTrashInput {
  return {
    path: input.path,
    source: input.source,
    ...(input.dryRun !== undefined ? { dryRun: input.dryRun } : {}),
    ...(input.confirmationToken !== undefined
      ? { confirmationToken: input.confirmationToken }
      : {}),
  };
}

function formatInboxTimestamp(date: Date): string {
  const parts = [
    date.getUTCFullYear(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
  ];

  return `${parts[0]}-${parts[1]}-${parts[2]}-${parts[3]}-${parts[4]}-${parts[5]}`;
}

function formatDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate(),
  )}`;
}

function normalizeTemplatePath(template: string): string {
  const trimmed = template.trim().replace(/\\/g, "/");

  if (trimmed.includes("/")) {
    return trimmed.endsWith(".md") ? trimmed : `${trimmed}.md`;
  }

  return `Templates/${trimmed.endsWith(".md") ? trimmed : `${trimmed}.md`}`;
}

function normalizeFolderPath(folder: string): string {
  return folder.trim().replace(/\\/g, "/").replace(/\/+$/u, "");
}

function normalizeNoteFilename(title: string): string {
  return title.trim().replace(/\s+/g, " ");
}

function buildWikilink(path: string): string {
  return `[[${path.replace(/\\/g, "/").replace(/\.md$/iu, "")}]]`;
}

function noteTitleFromPath(path: string): string {
  return path.replace(/\\/g, "/").split("/").at(-1)!.replace(/\.md$/iu, "");
}

function stringFrontmatter(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+/gmu, "")
    .replace(/\[\[([^\]]+)\]\]/gu, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/gu, "$1")
    .replace(/[*_`>#-]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

function extractImportantWords(markdown: string): string[] {
  const words = stripMarkdown(markdown)
    .toLocaleLowerCase("en-US")
    .match(/[\p{L}\p{N}]{4,}/gu);
  const counts = new Map<string, number>();

  for (const word of words ?? []) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort(
      (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
    )
    .slice(0, 8)
    .map(([word]) => word);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
