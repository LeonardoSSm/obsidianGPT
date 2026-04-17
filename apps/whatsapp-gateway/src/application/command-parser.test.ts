import { describe, expect, it } from "vitest";
import { loadConfig } from "../app/config.js";
import { parseWhatsAppCommand } from "./command-parser.js";

describe("parseWhatsAppCommand", () => {
  it("keeps a local host default and accepts HOST overrides for containers", () => {
    expect(loadConfig({}).host).toBe("127.0.0.1");
    expect(loadConfig({ HOST: "0.0.0.0" }).host).toBe("0.0.0.0");
    expect(
      loadConfig({ WHATSAPP_BAILEYS_ENABLED: "true" }).baileysEnabled,
    ).toBe(true);
    expect(
      loadConfig({ WHATSAPP_BAILEYS_VERSION: "2.3000.1031992593" })
        .baileysVersion,
    ).toEqual([2, 3000, 1031992593]);
  });

  it("parses required command aliases", () => {
    expect(parseWhatsAppCommand(message("/ping"))).toEqual({ kind: "ping" });
    expect(parseWhatsAppCommand(message("/help"))).toEqual({ kind: "help" });
    expect(parseWhatsAppCommand(message("/ajuda"))).toEqual({ kind: "help" });
    expect(parseWhatsAppCommand(message("/status"))).toEqual({
      kind: "status",
    });
  });

  it("parses capture, search, summarize and create-note commands", () => {
    expect(parseWhatsAppCommand(message("/capturar ideia"))).toEqual({
      kind: "capture",
      content: "ideia",
    });
    expect(parseWhatsAppCommand(message("/buscar mcp local"))).toEqual({
      kind: "search",
      query: "mcp local",
    });
    expect(parseWhatsAppCommand(message("/resumir Knowledge/MCP.md"))).toEqual({
      kind: "summarize",
      path: "Knowledge/MCP.md",
    });
    expect(parseWhatsAppCommand(message("/criar-nota Projeto X"))).toEqual({
      kind: "create-note",
      title: "Projeto X",
    });
  });

  it("parses append with a deterministic separator", () => {
    expect(
      parseWhatsAppCommand(message("/append Daily/2026-04-16.md | - revisar")),
    ).toEqual({
      kind: "append",
      path: "Daily/2026-04-16.md",
      content: "- revisar",
    });
  });

  it("turns free text into capture intent and rejects unknown slash commands", () => {
    expect(parseWhatsAppCommand(message("ideia solta"))).toEqual({
      kind: "free-text",
      content: "ideia solta",
    });
    expect(parseWhatsAppCommand(message("/mover a b")).kind).toBe("unknown");
  });
});

function message(text: string) {
  return {
    id: "msg-1",
    sender: "5511999999999",
    text,
    receivedAt: "2026-04-16T00:00:00.000Z",
  };
}
