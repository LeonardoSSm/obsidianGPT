import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { parseTransportCommand } from "./command-parser.js";
import { executeTransportCommand } from "./executor.js";
import { FileTransportQueue } from "./file-queue.js";
import { InMemoryMessageDeduper } from "./idempotency.js";
import { processTransportQueue } from "./processor.js";
import type { OutboundTransportMessage, TransportProvider } from "./types.js";
import { WhatsAppCloudTransportProvider } from "./whatsapp-adapter.js";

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

  it("persists queued transport jobs and restores them from disk", async () => {
    const queuePath = await createQueuePath();
    const queue = new FileTransportQueue({
      filePath: queuePath,
      clock: () => new Date("2026-04-16T00:00:00.000Z"),
    });

    await queue.enqueue({
      id: "msg-1",
      sender: "user-1",
      text: "/capture hello",
      receivedAt: "2026-04-16T00:00:00.000Z",
    });

    const restored = new FileTransportQueue({ filePath: queuePath });
    const next = await restored.nextPending();

    expect(next?.id).toBe("msg-1");
    expect(next?.status).toBe("processing");
    expect(next?.attempts).toBe(1);
  });

  it("processes queued messages through provider and application service", async () => {
    const queue = new FileTransportQueue({
      filePath: await createQueuePath(),
    });
    const sent: OutboundTransportMessage[] = [];
    const provider: TransportProvider = {
      async verifyInbound() {
        return true;
      },
      async parseInboundMessage() {
        return [];
      },
      async sendMessage(output) {
        sent.push(output);
      },
    };
    const service = {
      async captureInbox() {
        return {
          result: {
            path: "Inbox/capture.md",
          },
        };
      },
    } as unknown as VaultApplicationService;

    await queue.enqueue({
      id: "msg-1",
      sender: "user-1",
      text: "/capture hello",
      receivedAt: "2026-04-16T00:00:00.000Z",
    });
    const result = await processTransportQueue({
      queue,
      provider,
      service,
    });

    expect(result.completed).toBe(1);
    expect(sent).toEqual([
      {
        recipient: "user-1",
        text: "Captured in Inbox/capture.md",
      },
    ]);
    expect((await queue.list())[0]?.status).toBe("done");
  });

  it("parses WhatsApp Cloud API webhook messages without coupling core code", async () => {
    const provider = new WhatsAppCloudTransportProvider({
      verifyToken: "secret",
    });
    const request = {
      query: {
        "hub.verify_token": "secret",
      },
      body: {
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      id: "wamid.1",
                      from: "5511999999999",
                      timestamp: "1776297600",
                      text: {
                        body: "/capture hello",
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    };

    expect(await provider.verifyInbound(request)).toBe(true);
    expect(await provider.parseInboundMessage(request)).toEqual([
      {
        id: "wamid.1",
        sender: "5511999999999",
        text: "/capture hello",
        receivedAt: "2026-04-16T00:00:00.000Z",
      },
    ]);
  });
});

async function createQueuePath(): Promise<string> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "transport-queue-"));
  return path.join(directory, "queue.json");
}
