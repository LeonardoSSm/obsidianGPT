import { realpath, stat } from "node:fs/promises";
import path from "node:path";
import { PathPolicyError } from "@obsidian-vault-bridge/domain";

const DEFAULT_MARKDOWN_EXTENSIONS = [".md"];
const INVALID_SEGMENT_CHARS = /[<>:"|?*\u0000-\u001F]/u;

export interface NormalizeVaultPathOptions {
  kind: "file" | "directory";
  allowedExtensions?: string[];
}

export interface NormalizedVaultPath {
  relativePath: string;
  segments: string[];
  extension?: string;
}

export interface ResolvedVaultTarget extends NormalizedVaultPath {
  absolutePath: string;
  vaultRootRealPath: string;
  targetRealPath?: string;
}

export function normalizeVaultPath(
  input: string,
  options: NormalizeVaultPathOptions,
): NormalizedVaultPath {
  const allowedExtensions =
    options.allowedExtensions ?? DEFAULT_MARKDOWN_EXTENSIONS;
  const raw = input.trim();

  if (raw.length === 0) {
    throw new PathPolicyError("Vault path cannot be empty");
  }

  if (path.isAbsolute(raw) || /^[A-Za-z]:[\\/]/u.test(raw)) {
    throw new PathPolicyError("Vault path must be relative", { input });
  }

  const slashPath = raw.replace(/\\/g, "/").replace(/\/+$/u, "");

  if (slashPath.startsWith("/")) {
    throw new PathPolicyError("Vault path must not start at filesystem root", {
      input,
    });
  }

  if (slashPath.includes("//")) {
    throw new PathPolicyError("Vault path must not contain empty segments", {
      input,
    });
  }

  const segments = slashPath.split("/");

  for (const segment of segments) {
    validatePathSegment(segment, input);
  }

  const lastSegment = segments[segments.length - 1];
  if (lastSegment === undefined) {
    throw new PathPolicyError("Vault path cannot be empty");
  }

  const extension = path.posix.extname(lastSegment).toLowerCase();

  if (options.kind === "file" && !allowedExtensions.includes(extension)) {
    throw new PathPolicyError("File extension is not allowed", {
      input,
      extension,
      allowedExtensions,
    });
  }

  if (options.kind === "directory" && extension.length > 0) {
    throw new PathPolicyError("Directory path must not look like a file", {
      input,
      extension,
    });
  }

  return {
    relativePath: segments.join("/"),
    segments,
    ...(extension.length > 0 ? { extension } : {}),
  };
}

export async function resolveVaultTarget(
  vaultRootPath: string,
  input: string,
  options: NormalizeVaultPathOptions,
): Promise<ResolvedVaultTarget> {
  const normalized = normalizeVaultPath(input, options);
  const vaultRootRealPath = await realpath(vaultRootPath);
  const absolutePath = path.resolve(vaultRootRealPath, ...normalized.segments);

  assertPathInside(vaultRootRealPath, absolutePath);
  await assertExistingAncestorsStayInsideVault(
    vaultRootRealPath,
    normalized.segments,
  );

  const targetRealPath = await realpathIfExists(absolutePath);
  if (targetRealPath !== undefined) {
    assertPathInside(vaultRootRealPath, targetRealPath);
  }

  return {
    ...normalized,
    absolutePath,
    vaultRootRealPath,
    ...(targetRealPath !== undefined ? { targetRealPath } : {}),
  };
}

export function assertPathInside(
  rootPath: string,
  candidatePath: string,
): void {
  const root = normalizeForComparison(path.resolve(rootPath));
  const candidate = normalizeForComparison(path.resolve(candidatePath));
  const relative = path.relative(root, candidate);

  if (relative === "") {
    return;
  }

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new PathPolicyError(
      "Resolved path escapes the configured vault root",
      {
        rootPath,
        candidatePath,
      },
    );
  }
}

function validatePathSegment(segment: string, originalInput: string): void {
  if (segment.length === 0 || segment === "." || segment === "..") {
    throw new PathPolicyError("Vault path contains an unsafe segment", {
      input: originalInput,
      segment,
    });
  }

  if (segment.trim() !== segment) {
    throw new PathPolicyError(
      "Vault path segment has leading or trailing spaces",
      {
        input: originalInput,
        segment,
      },
    );
  }

  if (segment.includes("  ")) {
    throw new PathPolicyError("Vault path segment contains double spaces", {
      input: originalInput,
      segment,
    });
  }

  if (INVALID_SEGMENT_CHARS.test(segment)) {
    throw new PathPolicyError(
      "Vault path segment contains invalid characters",
      {
        input: originalInput,
        segment,
      },
    );
  }
}

async function assertExistingAncestorsStayInsideVault(
  vaultRootRealPath: string,
  segments: string[],
): Promise<void> {
  const ancestorSegments = segments.slice(0, -1);
  let cursor = vaultRootRealPath;

  for (const segment of ancestorSegments) {
    const next = path.join(cursor, segment);
    if (!(await exists(next))) {
      return;
    }

    const nextReal = await realpath(next);
    assertPathInside(vaultRootRealPath, nextReal);
    cursor = nextReal;
  }
}

async function realpathIfExists(
  candidatePath: string,
): Promise<string | undefined> {
  if (!(await exists(candidatePath))) {
    return undefined;
  }

  return realpath(candidatePath);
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

function normalizeForComparison(candidatePath: string): string {
  return process.platform === "win32"
    ? candidatePath.toLowerCase()
    : candidatePath;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
