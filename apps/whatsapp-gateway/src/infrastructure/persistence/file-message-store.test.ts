import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FileMessageRecordStore } from "./file-message-store.js";

describe("FileMessageRecordStore", () => {
  it("persists deduplication and recent message metadata", async () => {
    const filePath = path.join(
      await mkdtemp(path.join(os.tmpdir(), "wa-messages-")),
      "messages.json",
    );
    const store = new FileMessageRecordStore({
      filePath,
    });

    await store.record({
      id: "msg-1",
      sender: "5511999999999",
      receivedAt: "2026-04-16T00:00:00.000Z",
      processedAt: "2026-04-16T00:00:01.000Z",
      textPreview: "hello",
      commandKind: "free-text",
      status: "processed",
      responseText: "captured",
    });
    const restored = new FileMessageRecordStore({ filePath });

    expect(await restored.has("msg-1")).toBe(true);
    expect(await restored.recent()).toEqual([
      {
        id: "msg-1",
        sender: "5511999999999",
        receivedAt: "2026-04-16T00:00:00.000Z",
        processedAt: "2026-04-16T00:00:01.000Z",
        textPreview: "hello",
        commandKind: "free-text",
        status: "processed",
        responseText: "captured",
      },
    ]);
  });
});
