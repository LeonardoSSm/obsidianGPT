import { loadConfig } from "./app/config.js";
import { BaileysEngineAdapter } from "./infrastructure/baileys/baileys-engine-adapter.js";
import { startWhatsAppAdminServer } from "./infrastructure/http/admin-server.js";
import { FileSessionStore } from "./infrastructure/persistence/file-session-store.js";

const config = loadConfig();
const sessionStore = new FileSessionStore({
  filePath: config.sessionFilePath,
});
const engine = new BaileysEngineAdapter({
  sessionStore,
});

startWhatsAppAdminServer({
  engine,
  port: config.port,
});

console.log(
  `whatsapp-gateway admin listening on http://127.0.0.1:${config.port}`,
);
