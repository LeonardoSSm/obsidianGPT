import { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { VaultFileSystem } from "@obsidian-vault-bridge/vault-fs";
import { bootstrapWhatsAppGateway } from "./app/bootstrap.js";
import { loadConfig } from "./app/config.js";
import { WhatsAppMessageRouter } from "./application/message-router.js";
import {
  AllowlistAuthorizer,
  InMemorySenderRateLimiter,
} from "./application/security.js";
import { BaileysEngineAdapter } from "./infrastructure/baileys/baileys-engine-adapter.js";
import { RealBaileysDriver } from "./infrastructure/baileys/real-baileys-driver.js";
import { VaultApplicationCoreBridge } from "./infrastructure/core/vault-application-core-bridge.js";
import { startWhatsAppAdminServer } from "./infrastructure/http/admin-server.js";
import { JsonConsoleLogger } from "./infrastructure/logging/structured-logger.js";
import { FileMessageRecordStore } from "./infrastructure/persistence/file-message-store.js";
import { FileSessionStore } from "./infrastructure/persistence/file-session-store.js";

const config = loadConfig();
const logger = new JsonConsoleLogger();
const sessionStore = new FileSessionStore({
  filePath: config.sessionFilePath,
});
const engine = new BaileysEngineAdapter({
  sessionStore,
  ...(config.baileysEnabled
    ? {
        driver: new RealBaileysDriver({
          authDir: config.baileysAuthDir,
          ...(config.baileysVersion !== undefined
            ? { version: config.baileysVersion }
            : {}),
        }),
      }
    : {}),
});
const messageStore = new FileMessageRecordStore({
  filePath: config.messageStoreFilePath,
  maxRecords: config.messageStoreMaxRecords,
});
const vault = new VaultFileSystem({
  rootPath: config.vaultRootPath,
});
const core = new VaultApplicationCoreBridge(
  new VaultApplicationService({
    vault,
  }),
);
const router = new WhatsAppMessageRouter({
  core,
  engine,
  authorizer: new AllowlistAuthorizer({
    restrictedMode: config.restrictedMode,
    allowedSenders: config.allowedSenders,
  }),
  rateLimiter: new InMemorySenderRateLimiter({
    maxMessages: config.rateLimitMaxMessages,
    windowMs: config.rateLimitWindowMs,
  }),
  messageStore,
  logger,
});

bootstrapWhatsAppGateway({
  engine,
  router,
});

startWhatsAppAdminServer({
  engine,
  messageStore,
  host: config.host,
  port: config.port,
});

console.log(
  `whatsapp-gateway admin listening on http://${config.host}:${config.port}`,
);

if (config.baileysEnabled && config.baileysAutoStart) {
  engine.start().catch((error: unknown) => {
    logger.error("whatsapp.engine_start_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  });
}
