import type { ParsedTransportCommand } from "./types.js";

export function parseTransportCommand(text: string): ParsedTransportCommand {
  const trimmed = text.trim();

  if (trimmed.startsWith("/capture ")) {
    return {
      kind: "capture",
      content: trimmed.slice("/capture ".length).trim(),
    };
  }

  if (trimmed.startsWith("/summarize ")) {
    const path = readKeyValue(trimmed, "path");
    return path === undefined
      ? { kind: "unknown", reason: "Missing path" }
      : { kind: "summarize", path };
  }

  if (trimmed.startsWith("/append ")) {
    const path = readKeyValue(trimmed, "path");
    const content = readKeyValue(trimmed, "content");
    const heading = readKeyValue(trimmed, "heading");

    if (path === undefined || content === undefined) {
      return {
        kind: "unknown",
        reason: "Missing path or content",
      };
    }

    return {
      kind: "append",
      path,
      content,
      ...(heading !== undefined ? { heading } : {}),
    };
  }

  if (/inbox|captura|capture/iu.test(trimmed)) {
    return {
      kind: "capture",
      content: trimmed,
    };
  }

  return {
    kind: "unknown",
    reason: "Unsupported command",
  };
}

function readKeyValue(text: string, key: string): string | undefined {
  const match = new RegExp(`${key}="([^"]+)"`, "u").exec(text);
  return match?.[1];
}
