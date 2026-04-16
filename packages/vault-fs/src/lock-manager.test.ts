import { describe, expect, it } from "vitest";
import { InMemoryLockManager } from "./lock-manager.js";

describe("InMemoryLockManager", () => {
  it("serializes operations for the same key", async () => {
    const locks = new InMemoryLockManager();
    const events: string[] = [];

    await Promise.all([
      locks.withLock("note", async () => {
        events.push("a:start");
        await new Promise((resolve) => setTimeout(resolve, 10));
        events.push("a:end");
      }),
      locks.withLock("note", async () => {
        events.push("b:start");
        events.push("b:end");
      }),
    ]);

    expect(events).toEqual(["a:start", "a:end", "b:start", "b:end"]);
  });
});
