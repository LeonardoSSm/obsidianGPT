import { GitSnapshotter } from "@obsidian-vault-bridge/audit";
import { startVaultApiServer } from "./server.js";

const vaultRootPath = process.env["VAULT_ROOT"] ?? "examples/sample-vault";
const port = Number(process.env["PORT"] ?? 3077);
const gitSnapshotsEnabled = process.env["GIT_SNAPSHOT_ENABLED"] === "true";

startVaultApiServer({
  vaultRootPath,
  port,
  snapshotter: new GitSnapshotter({
    vaultRootPath,
    enabled: gitSnapshotsEnabled,
  }),
});
console.log(`vault-api listening on http://127.0.0.1:${port}`);
