import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ConnectionEvent } from "../../domain/types.js";
import type { BaileysDriverPort } from "./baileys-engine-adapter.js";
import { BaileysEngineAdapter } from "./baileys-engine-adapter.js";
import { FileSessionStore } from "../persistence/file-session-store.js";

describe("BaileysEngineAdapter", () => {
  it("keeps Baileys behind a driver port and persists connection updates", async () => {
    const store = new FileSessionStore({
      filePath: path.join(
        await mkdtemp(path.join(os.tmpdir(), "wa-baileys-")),
        "session.json",
      ),
    });
    const driver = createDriver();
    const engine = new BaileysEngineAdapter({
      sessionStore: store,
      driver,
    });

    await engine.start();
    await driver.emitConnection({ status: "qr_pending", qrCode: "qr-code" });

    expect(await engine.getSessionStatus()).toBe("qr_pending");
    expect(await engine.getQrCode()).toBe("qr-code");
  });

  it("fails clearly when the Baileys driver is not configured", async () => {
    const engine = new BaileysEngineAdapter({
      sessionStore: new FileSessionStore({
        filePath: path.join(
          await mkdtemp(path.join(os.tmpdir(), "wa-baileys-")),
          "session.json",
        ),
      }),
    });

    await expect(engine.start()).rejects.toThrow("Baileys driver");
  });
});

interface TestBaileysDriver extends BaileysDriverPort {
  emitConnection(event: ConnectionEvent): Promise<void>;
}

function createDriver(): TestBaileysDriver {
  let connectionHandler: Parameters<
    BaileysDriverPort["onConnectionUpdate"]
  >[0] = async () => {};

  return {
    async start() {},
    async stop() {},
    async sendText() {
      return { sent: true };
    },
    async sendMedia() {
      return { sent: true };
    },
    onMessage() {},
    onConnectionUpdate(handler) {
      connectionHandler = handler;
    },
    async emitConnection(event) {
      await connectionHandler(event);
    },
  };
}
