import { describe, expect, it } from "vitest";
import type { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { parseTransportCommand } from "./command-parser.js";
import { executeTransportCommand } from "./executor.js";
import { InMemoryMessageDeduper } from "./idempotency.js";

describe("transport command parser", () => {
  it("parses explicit capture commands", () => {
    expect(parseTransportCommand("/capture hello")).toEqual({
      kind: "capture",
      content: "hello",
    });
  });

  it("parses explicit append commands", () => {
    expect(
      parseTransportCommand(
        '/append path="Daily/2026-04-16.md" heading="Tarefas" content="- revisar"',
      ),
    ).toEqual({
      kind: "append",
      path: "Daily/2026-04-16.md",
      heading: "Tarefas",
      content: "- revisar",
    });
  });

  it("deduplicates messages by id", () => {
    const deduper = new InMemoryMessageDeduper();

    expect(deduper.shouldProcess("msg-1")).toBe(true);
    expect(deduper.shouldProcess("msg-1")).toBe(false);
  });

  it("executes parsed commands through the application service", async () => {
    const calls: unknown[] = [];
    const service = {
      async captureInbox(input: unknown) {
        calls.push(input);
        return {
          result: {
            path: "Inbox/capture.md",
          },
        };
      },
    } as unknown as VaultApplicationService;

    const result = await executeTransportCommand(service, {
      kind: "capture",
      content: "hello",
    });

    expect(result.handled).toBe(true);
    expect(result.text).toContain("Inbox/capture.md");
    expect(calls).toEqual([
      {
        content: "hello",
        source: "transport",
      },
    ]);
  });
});
