import { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";
import { startStdioMcpServer } from "./stdio.js";

const vaultRootPath = process.env["VAULT_ROOT"] ?? "examples/sample-vault";
const vault = new VaultFileSystem({
  rootPath: vaultRootPath,
});
const service = new VaultApplicationService({
  vault,
});

startStdioMcpServer(service);
