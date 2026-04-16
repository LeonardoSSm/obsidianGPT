import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@obsidian-vault-bridge/audit": fromRoot("./packages/audit/src/index.ts"),
      "@obsidian-vault-bridge/application": fromRoot(
        "./packages/application/src/index.ts",
      ),
      "@obsidian-vault-bridge/domain": fromRoot(
        "./packages/domain/src/index.ts",
      ),
      "@obsidian-vault-bridge/markdown-engine": fromRoot(
        "./packages/markdown-engine/src/index.ts",
      ),
      "@obsidian-vault-bridge/security": fromRoot(
        "./packages/security/src/index.ts",
      ),
      "@obsidian-vault-bridge/search-index": fromRoot(
        "./packages/search-index/src/index.ts",
      ),
      "@obsidian-vault-bridge/shared-types": fromRoot(
        "./packages/shared-types/src/index.ts",
      ),
      "@obsidian-vault-bridge/template-engine": fromRoot(
        "./packages/template-engine/src/index.ts",
      ),
      "@obsidian-vault-bridge/test-utils": fromRoot(
        "./packages/test-utils/src/index.ts",
      ),
      "@obsidian-vault-bridge/vault-fs": fromRoot(
        "./packages/vault-fs/src/index.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
  },
});
