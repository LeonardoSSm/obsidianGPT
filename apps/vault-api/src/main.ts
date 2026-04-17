import { GitSnapshotter } from "@obsidian-vault-bridge/audit";
import { loadVaultApiRuntimeConfig } from "./config.js";
import { startVaultApiServer } from "./server.js";

const config = loadVaultApiRuntimeConfig();

startVaultApiServer({
  vaultRootPath: config.vaultRootPath,
  host: config.host,
  port: config.port,
  snapshotter: new GitSnapshotter({
    vaultRootPath: config.vaultRootPath,
    enabled: config.gitSnapshotsEnabled,
  }),
});
console.log(`vault-api listening on http://${config.host}:${config.port}`);
