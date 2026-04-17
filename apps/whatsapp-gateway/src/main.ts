import { loadConfig } from "./app/config.js";
import { BaileysEngineAdapter } from "./infrastructure/baileys/baileys-engine-adapter.js";
import { startWhatsAppAdminServer } from "./infrastructure/http/admin-server.js";
import { FileMessageRecordStore } from "./infrastructure/persistence/file-message-store.js";
import { FileSessionStore } from "./infrastructure/persistence/file-session-store.js";

const config = loadConfig();
const sessionStore = new FileSessionStore({
  filePath: config.sessionFilePath,
});
const engine = new BaileysEngineAdapter({
  sessionStore,
});
const messageStore = new FileMessageRecordStore({
  filePath: config.messageStoreFilePath,
  maxRecords: config.messageStoreMaxRecords,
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
