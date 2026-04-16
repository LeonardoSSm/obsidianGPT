import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export interface TempVaultOptions {
  files?: Record<string, string>;
}

export interface TempVault {
  parentPath: string;
  rootPath: string;
}

export async function createTempVault(
  options: TempVaultOptions = {},
): Promise<TempVault> {
  const parentPath = await mkdtemp(path.join(tmpdir(), "ovb-"));
  const rootPath = path.join(parentPath, "Vault");

  await mkdir(rootPath, { recursive: true });
  await Promise.all(
    Object.entries(options.files ?? {}).map(async ([relativePath, content]) => {
      const absolutePath = path.join(rootPath, ...relativePath.split("/"));
      await mkdir(path.dirname(absolutePath), { recursive: true });
      await writeFile(absolutePath, content, "utf8");
    }),
  );

  return { parentPath, rootPath };
}
