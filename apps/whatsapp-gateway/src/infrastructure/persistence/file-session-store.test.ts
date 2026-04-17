import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FileSessionStore } from "./file-session-store.js";

describe("FileSessionStore", () => {
  it("persists session status and QR code locally", async () => {
    const filePath = path.join(
      await mkdtemp(path.join(os.tmpdir(), "wa-session-")),
      "session.json",
    );
    const store = new FileSessionStore({
      filePath,
      clock: () => new Date("2026-04-16T00:00:00.000Z"),
    });

    await store.set({
      status: "qr_pending",
      qrCode: "qr-code",
    });
    const restored = new FileSessionStore({ filePath });

    expect(await restored.get()).toEqual({
      status: "qr_pending",
      qrCode: "qr-code",
      updatedAt: "2026-04-16T00:00:00.000Z",
    });
  });
});
