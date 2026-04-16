import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  realpath,
  rename,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  FileAuditLogger,
  NoopSnapshotter,
  type AuditLogger,
  type Snapshotter,
} from "@obsidian-vault-bridge/audit";
import {
  VaultOperationError,
  buildDefaultFrontmatter,
} from "@obsidian-vault-bridge/domain";
import {
  appendMarkdown,
  parseMarkdownNote,
  renderMarkdownNote,
  updateMarkdownSection,
} from "@obsidian-vault-bridge/markdown-engine";
import {
  assertPathInside,
  resolveVaultTarget,
} from "@obsidian-vault-bridge/security";
import type {
  DiffSummary,
  NoteFrontmatter,
  NoteType,
  OperationEnvelope,
  OperationSource,
  ParsedMarkdownNote,
  SectionUpdateMode,
} from "@obsidian-vault-bridge/shared-types";
import { buildTextDiff } from "./diff.js";
import { sha256 } from "./hash.js";
import { InMemoryLockManager, type LockManager } from "./lock-manager.js";

export interface VaultFileSystemOptions {
  rootPath: string;
  auditLogger?: AuditLogger;
  snapshotter?: Snapshotter;
  lockManager?: LockManager;
  clock?: () => Date;
  idFactory?: () => string;
}

export interface ReadNoteResult extends ParsedMarkdownNote {
  path: string;
}

export interface ListMarkdownNotesInput {
  folder?: string;
}

export interface CreateMarkdownNoteInput {
  path: string;
  title: string;
  type?: NoteType;
  source: OperationSource;
  body?: string;
  tags?: string[];
  frontmatter?: Record<string, unknown>;
  dryRun?: boolean;
}

export interface CreateMarkdownNoteResult {
  path: string;
  frontmatter: NoteFrontmatter;
  content: string;
}

export interface CreateFolderInput {
  path: string;
  source: OperationSource;
  dryRun?: boolean;
}

export interface CreateFolderResult {
  path: string;
  created: boolean;
}

export interface AppendToNoteInput {
  path: string;
  content: string;
  source: OperationSource;
  heading?: string;
  dryRun?: boolean;
}

export interface UpdateNoteSectionInput {
  path: string;
  heading: string;
  mode: SectionUpdateMode;
  content: string;
  source: OperationSource;
  dryRun?: boolean;
}

export interface UpdateNoteResult {
  path: string;
  content: string;
  sectionFound?: boolean;
}

export interface MoveNoteToTrashInput {
  path: string;
  source: OperationSource;
  dryRun?: boolean;
  confirmationToken?: string;
}

export interface MoveNoteToTrashResult {
  sourcePath: string;
  trashPath: string;
  moved: boolean;
}

export class VaultFileSystem {
  private readonly rootPath: string;
  private readonly auditLogger: AuditLogger;
  private readonly snapshotter: Snapshotter;
  private readonly lockManager: LockManager;
  private readonly clock: () => Date;
  private readonly idFactory: () => string;

  constructor(options: VaultFileSystemOptions) {
    this.rootPath = options.rootPath;
    this.auditLogger =
      options.auditLogger ??
      new FileAuditLogger({ vaultRootPath: options.rootPath });
    this.snapshotter = options.snapshotter ?? new NoopSnapshotter();
    this.lockManager = options.lockManager ?? new InMemoryLockManager();
    this.clock = options.clock ?? (() => new Date());
    this.idFactory = options.idFactory ?? randomUUID;
  }

  async readNote(relativePath: string): Promise<ReadNoteResult> {
    const target = await resolveVaultTarget(this.rootPath, relativePath, {
      kind: "file",
      allowedExtensions: [".md"],
    });
    const content = await readFile(target.absolutePath, "utf8");
    const parsed = parseMarkdownNote(content);

    return {
      path: target.relativePath,
      ...parsed,
    };
  }

  async listMarkdownNotes(
    input: ListMarkdownNotesInput = {},
  ): Promise<ReadNoteResult[]> {
    const root = await realpath(this.rootPath);
    const start =
      input.folder === undefined
        ? { absolutePath: root, vaultRootRealPath: root }
        : await resolveVaultTarget(this.rootPath, input.folder, {
            kind: "directory",
          });
    const files = await collectMarkdownFiles(
      start.absolutePath,
      start.vaultRootRealPath,
    );

    const notes = await Promise.all(
      files.map(async (absolutePath) => {
        const relativePath = toVaultRelativePath(
          start.vaultRootRealPath,
          absolutePath,
        );
        return this.readNote(relativePath);
      }),
    );

    return notes.sort((left, right) => left.path.localeCompare(right.path));
  }

  async createMarkdownNote(
    input: CreateMarkdownNoteInput,
  ): Promise<OperationEnvelope<CreateMarkdownNoteResult>> {
    const dryRun = input.dryRun ?? false;
    const operationId = this.idFactory();
    const now = this.clock();
    const timestamp = now.toISOString();
    const target = await resolveVaultTarget(this.rootPath, input.path, {
      kind: "file",
      allowedExtensions: [".md"],
    });

    if (await exists(target.absolutePath)) {
      throw new VaultOperationError("Refusing to overwrite an existing note", {
        path: target.relativePath,
      });
    }

    const frontmatterInput = {
      id: this.idFactory(),
      title: input.title,
      source: input.source,
      timestamp,
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      ...(input.frontmatter !== undefined ? { extra: input.frontmatter } : {}),
    };
    const frontmatter = buildDefaultFrontmatter(frontmatterInput);
    const body = input.body ?? "";
    const content = ensureTrailingNewline(
      renderMarkdownNote(frontmatter, body),
    );
    const diffSummary: DiffSummary[] = [
      {
        path: target.relativePath,
        changeType: "create",
        afterHash: sha256(content),
        preview: buildTextDiff(target.relativePath, "", content),
      },
    ];

    const envelope: OperationEnvelope<CreateMarkdownNoteResult> = {
      success: true,
      operationId,
      dryRun,
      affectedFiles: [target.relativePath],
      diffSummary,
      warnings: [],
      result: {
        path: target.relativePath,
        frontmatter,
        content,
      },
    };

    if (dryRun) {
      return envelope;
    }

    try {
      await this.lockManager.withLock(target.absolutePath, async () => {
        await this.snapshotter.snapshot({
          operationId,
          source: input.source,
          command: "createMarkdownNote",
          affectedFiles: [target.relativePath],
        });
        await mkdir(path.dirname(target.absolutePath), { recursive: true });
        await writeFileAtomically(target.absolutePath, content, operationId, {
          replaceExisting: false,
        });
      });
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "createMarkdownNote",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "success",
      });
      return envelope;
    } catch (error) {
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "createMarkdownNote",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "failure",
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async createFolder(
    input: CreateFolderInput,
  ): Promise<OperationEnvelope<CreateFolderResult>> {
    const dryRun = input.dryRun ?? false;
    const operationId = this.idFactory();
    const now = this.clock();
    const timestamp = now.toISOString();
    const target = await resolveVaultTarget(this.rootPath, input.path, {
      kind: "directory",
    });
    const alreadyExists = await exists(target.absolutePath);

    if (alreadyExists && !(await isDirectory(target.absolutePath))) {
      throw new VaultOperationError("Refusing to treat a file as a folder", {
        path: target.relativePath,
      });
    }

    const diffSummary: DiffSummary[] = alreadyExists
      ? []
      : [
          {
            path: target.relativePath,
            changeType: "mkdir",
          },
        ];
    const envelope: OperationEnvelope<CreateFolderResult> = {
      success: true,
      operationId,
      dryRun,
      affectedFiles: alreadyExists ? [] : [target.relativePath],
      diffSummary,
      warnings: alreadyExists ? ["Folder already exists"] : [],
      result: {
        path: target.relativePath,
        created: !alreadyExists,
      },
    };

    if (dryRun || alreadyExists) {
      return envelope;
    }

    try {
      await this.lockManager.withLock(target.absolutePath, async () => {
        await this.snapshotter.snapshot({
          operationId,
          source: input.source,
          command: "createFolder",
          affectedFiles: [target.relativePath],
        });
        await mkdir(target.absolutePath, { recursive: true });
      });
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "createFolder",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "success",
      });
      return envelope;
    } catch (error) {
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "createFolder",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "failure",
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async appendToNote(
    input: AppendToNoteInput,
  ): Promise<OperationEnvelope<UpdateNoteResult>> {
    const dryRun = input.dryRun ?? false;
    const operationId = this.idFactory();
    const timestamp = this.clock().toISOString();
    const target = await resolveVaultTarget(this.rootPath, input.path, {
      kind: "file",
      allowedExtensions: [".md"],
    });
    const previousContent = await readFile(target.absolutePath, "utf8");
    const previousHash = sha256(previousContent);
    const parsed = parseMarkdownNote(previousContent);
    const updatedBody =
      input.heading === undefined
        ? appendMarkdown(parsed.body, input.content)
        : updateMarkdownSection({
            markdown: parsed.body,
            heading: input.heading,
            mode: "append",
            content: input.content,
          }).markdown;
    const nextContent = ensureTrailingNewline(
      renderMarkdownNote(
        {
          ...parsed.frontmatter,
          updated_at: timestamp,
        },
        updatedBody,
      ),
    );
    const nextHash = sha256(nextContent);
    const diffSummary: DiffSummary[] = [
      {
        path: target.relativePath,
        changeType: "update",
        beforeHash: previousHash,
        afterHash: nextHash,
        preview: buildTextDiff(
          target.relativePath,
          previousContent,
          nextContent,
        ),
      },
    ];
    const envelope: OperationEnvelope<UpdateNoteResult> = {
      success: true,
      operationId,
      dryRun,
      affectedFiles: [target.relativePath],
      diffSummary,
      warnings:
        previousHash === nextHash ? ["No content changes detected"] : [],
      result: {
        path: target.relativePath,
        content: nextContent,
      },
    };

    if (dryRun) {
      return envelope;
    }

    try {
      await this.lockManager.withLock(target.absolutePath, async () => {
        await this.snapshotter.snapshot({
          operationId,
          source: input.source,
          command: "appendToNote",
          affectedFiles: [target.relativePath],
        });
        await writeFileAtomically(
          target.absolutePath,
          nextContent,
          operationId,
        );
      });
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "appendToNote",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "success",
      });
      return envelope;
    } catch (error) {
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "appendToNote",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "failure",
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async updateNoteSection(
    input: UpdateNoteSectionInput,
  ): Promise<OperationEnvelope<UpdateNoteResult>> {
    const dryRun = input.dryRun ?? false;
    const operationId = this.idFactory();
    const timestamp = this.clock().toISOString();
    const target = await resolveVaultTarget(this.rootPath, input.path, {
      kind: "file",
      allowedExtensions: [".md"],
    });
    const previousContent = await readFile(target.absolutePath, "utf8");
    const previousHash = sha256(previousContent);
    const parsed = parseMarkdownNote(previousContent);
    const sectionUpdate = updateMarkdownSection({
      markdown: parsed.body,
      heading: input.heading,
      mode: input.mode,
      content: input.content,
    });
    const nextContent = ensureTrailingNewline(
      renderMarkdownNote(
        {
          ...parsed.frontmatter,
          updated_at: timestamp,
        },
        sectionUpdate.markdown,
      ),
    );
    const nextHash = sha256(nextContent);
    const diffSummary: DiffSummary[] = [
      {
        path: target.relativePath,
        changeType: "update",
        beforeHash: previousHash,
        afterHash: nextHash,
        preview: buildTextDiff(
          target.relativePath,
          previousContent,
          nextContent,
        ),
      },
    ];
    const envelope: OperationEnvelope<UpdateNoteResult> = {
      success: true,
      operationId,
      dryRun,
      affectedFiles: [target.relativePath],
      diffSummary,
      warnings: [
        ...(sectionUpdate.found
          ? []
          : ["Heading did not exist and was created"]),
        ...(previousHash === nextHash ? ["No content changes detected"] : []),
      ],
      result: {
        path: target.relativePath,
        content: nextContent,
        sectionFound: sectionUpdate.found,
      },
    };

    if (dryRun) {
      return envelope;
    }

    try {
      await this.lockManager.withLock(target.absolutePath, async () => {
        await this.snapshotter.snapshot({
          operationId,
          source: input.source,
          command: "updateNoteSection",
          affectedFiles: [target.relativePath],
        });
        await writeFileAtomically(
          target.absolutePath,
          nextContent,
          operationId,
        );
      });
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "updateNoteSection",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "success",
      });
      return envelope;
    } catch (error) {
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "updateNoteSection",
        affectedFiles: [target.relativePath],
        diffSummary,
        result: "failure",
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async moveNoteToTrash(
    input: MoveNoteToTrashInput,
  ): Promise<OperationEnvelope<MoveNoteToTrashResult>> {
    const dryRun = input.dryRun ?? false;
    const operationId = this.idFactory();
    const now = this.clock();
    const timestamp = now.toISOString();
    const sourceTarget = await resolveVaultTarget(this.rootPath, input.path, {
      kind: "file",
      allowedExtensions: [".md"],
    });
    const previousContent = await readFile(sourceTarget.absolutePath, "utf8");
    const contentHash = sha256(previousContent);
    const trashPath = buildTrashPath(sourceTarget.relativePath, now);
    const trashTarget = await resolveVaultTarget(this.rootPath, trashPath, {
      kind: "file",
      allowedExtensions: [".md"],
    });
    const confirmationToken = createConfirmationToken("moveNoteToTrash", [
      sourceTarget.relativePath,
    ]);
    const diffSummary: DiffSummary[] = [
      {
        path: sourceTarget.relativePath,
        changeType: "move",
        beforeHash: contentHash,
        afterHash: contentHash,
        preview: `Move ${sourceTarget.relativePath} -> ${trashTarget.relativePath}`,
      },
    ];
    const envelope: OperationEnvelope<MoveNoteToTrashResult> = {
      success: true,
      operationId,
      dryRun,
      affectedFiles: [sourceTarget.relativePath, trashTarget.relativePath],
      diffSummary,
      warnings: [],
      confirmation: {
        required: true,
        reason:
          "Moving a note to the logical trash changes its canonical location and requires explicit confirmation.",
        token: confirmationToken,
        affectedCount: 1,
      },
      result: {
        sourcePath: sourceTarget.relativePath,
        trashPath: trashTarget.relativePath,
        moved: false,
      },
    };

    if (dryRun) {
      return envelope;
    }

    if (input.confirmationToken !== confirmationToken) {
      throw new VaultOperationError(
        "Confirmation token is required to move a note to trash",
        {
          path: sourceTarget.relativePath,
        },
      );
    }

    if (await exists(trashTarget.absolutePath)) {
      throw new VaultOperationError("Trash target already exists", {
        path: trashTarget.relativePath,
      });
    }

    try {
      await this.lockManager.withLock(sourceTarget.absolutePath, async () => {
        await this.snapshotter.snapshot({
          operationId,
          source: input.source,
          command: "moveNoteToTrash",
          affectedFiles: [sourceTarget.relativePath, trashTarget.relativePath],
        });
        await mkdir(path.dirname(trashTarget.absolutePath), {
          recursive: true,
        });
        await rename(sourceTarget.absolutePath, trashTarget.absolutePath);
      });
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "moveNoteToTrash",
        affectedFiles: [sourceTarget.relativePath, trashTarget.relativePath],
        diffSummary,
        result: "success",
      });
      return {
        ...envelope,
        result: {
          sourcePath: sourceTarget.relativePath,
          trashPath: trashTarget.relativePath,
          moved: true,
        },
      };
    } catch (error) {
      await this.auditLogger.record({
        operationId,
        timestamp,
        source: input.source,
        command: "moveNoteToTrash",
        affectedFiles: [sourceTarget.relativePath, trashTarget.relativePath],
        diffSummary,
        result: "failure",
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}

export function createConfirmationToken(
  command: string,
  affectedFiles: string[],
): string {
  const canonical = affectedFiles
    .map((affectedFile) => affectedFile.replace(/\\/g, "/"))
    .sort()
    .join("\n");

  return createHash("sha256")
    .update(`${command}\n${canonical}`, "utf8")
    .digest("hex");
}

async function writeFileAtomically(
  absolutePath: string,
  content: string,
  operationId: string,
  options: { replaceExisting?: boolean } = {},
): Promise<void> {
  const directory = path.dirname(absolutePath);
  const baseName = path.basename(absolutePath);
  const tempPath = path.join(directory, `.${baseName}.${operationId}.tmp`);

  try {
    await writeFile(tempPath, content, { encoding: "utf8", flag: "wx" });
    if (options.replaceExisting === false && (await exists(absolutePath))) {
      throw new VaultOperationError("Refusing to replace an existing file", {
        path: absolutePath,
      });
    }
    await rename(tempPath, absolutePath);
  } catch (error) {
    await unlinkIfExists(tempPath);
    throw error;
  }
}

async function exists(candidatePath: string): Promise<boolean> {
  try {
    await stat(candidatePath);
    return true;
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

async function unlinkIfExists(candidatePath: string): Promise<void> {
  try {
    await unlink(candidatePath);
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return;
    }

    throw error;
  }
}

async function isDirectory(candidatePath: string): Promise<boolean> {
  return (await stat(candidatePath)).isDirectory();
}

async function collectMarkdownFiles(
  directoryPath: string,
  vaultRootRealPath: string,
): Promise<string[]> {
  assertPathInside(vaultRootRealPath, directoryPath);
  const entries = await readdir(directoryPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const absolutePath = path.join(directoryPath, entry.name);
    assertPathInside(vaultRootRealPath, absolutePath);

    if (entry.isDirectory()) {
      files.push(
        ...(await collectMarkdownFiles(absolutePath, vaultRootRealPath)),
      );
      continue;
    }

    if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".md") {
      files.push(absolutePath);
    }
  }

  return files;
}

function toVaultRelativePath(
  vaultRootRealPath: string,
  absolutePath: string,
): string {
  return path.relative(vaultRootRealPath, absolutePath).replace(/\\/g, "/");
}

function ensureTrailingNewline(content: string): string {
  return content.endsWith("\n") ? content : `${content}\n`;
}

function buildTrashPath(relativePath: string, date: Date): string {
  const baseName = path.basename(relativePath.replace(/\\/g, "/"));
  return `Archive/_Trash/${formatTrashTimestamp(date)}-${baseName}`;
}

function formatTrashTimestamp(date: Date): string {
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

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
