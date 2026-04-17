import type {
  IncomingMessage,
  ParsedWhatsAppCommand,
} from "../domain/types.js";

export function parseWhatsAppCommand(
  message: IncomingMessage,
): ParsedWhatsAppCommand {
  const text = sanitizeMessageText(message.text);

  if (text.length === 0) {
    return {
      kind: "unknown",
      reason: "Mensagem vazia.",
    };
  }

  const lower = text.toLocaleLowerCase("pt-BR");

  if (lower === "/ping") {
    return { kind: "ping" };
  }

  if (lower === "/help" || lower === "/ajuda") {
    return { kind: "help" };
  }

  if (lower === "/status") {
    return { kind: "status" };
  }

  if (startsWithCommand(lower, ["/capturar ", "/capture "])) {
    return requiredTail(text, "capture", "Informe o texto para capturar.");
  }

  if (startsWithCommand(lower, ["/buscar ", "/search "])) {
    const query = tailAfterFirstSpace(text);
    return query.length === 0
      ? { kind: "unknown", reason: "Informe o termo de busca." }
      : { kind: "search", query };
  }

  if (startsWithCommand(lower, ["/resumir ", "/summarize "])) {
    const path = tailAfterFirstSpace(text);
    return path.length === 0
      ? { kind: "unknown", reason: "Informe a nota para resumir." }
      : { kind: "summarize", path };
  }

  if (startsWithCommand(lower, ["/criar-nota ", "/create-note "])) {
    const title = tailAfterFirstSpace(text);
    return title.length === 0
      ? { kind: "unknown", reason: "Informe o titulo da nota." }
      : { kind: "create-note", title };
  }

  if (startsWithCommand(lower, ["/append "])) {
    const raw = tailAfterFirstSpace(text);
    const separatorIndex = raw.indexOf("|");
    if (separatorIndex === -1) {
      return {
        kind: "unknown",
        reason: "Use /append <nota> | <conteudo>.",
      };
    }

    const path = raw.slice(0, separatorIndex).trim();
    const content = raw.slice(separatorIndex + 1).trim();
    return path.length === 0 || content.length === 0
      ? { kind: "unknown", reason: "Use /append <nota> | <conteudo>." }
      : {
          kind: "append",
          path,
          content,
        };
  }

  if (text.startsWith("/")) {
    return {
      kind: "unknown",
      reason: "Comando nao suportado. Envie /help para ver opcoes.",
    };
  }

  return {
    kind: "free-text",
    content: text,
  };
}

function requiredTail(
  text: string,
  kind: "capture",
  emptyReason: string,
): ParsedWhatsAppCommand {
  const content = tailAfterFirstSpace(text);
  return content.length === 0
    ? {
        kind: "unknown",
        reason: emptyReason,
      }
    : {
        kind,
        content,
      };
}

function sanitizeMessageText(text: string): string {
  return text
    .replace(/\u0000/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function startsWithCommand(text: string, commands: string[]): boolean {
  return commands.some((command) => text.startsWith(command));
}

function tailAfterFirstSpace(text: string): string {
  const spaceIndex = text.indexOf(" ");
  return spaceIndex === -1 ? "" : text.slice(spaceIndex + 1).trim();
}
