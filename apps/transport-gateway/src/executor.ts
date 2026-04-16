import type { VaultApplicationService } from "@obsidian-vault-bridge/application";
import type { ParsedTransportCommand } from "./types.js";

export interface TransportCommandExecutionResult {
  handled: boolean;
  text: string;
  result?: unknown;
}

export async function executeTransportCommand(
  service: VaultApplicationService,
  command: ParsedTransportCommand,
): Promise<TransportCommandExecutionResult> {
  switch (command.kind) {
    case "capture": {
      const result = await service.captureInbox({
        content: command.content,
        source: "transport",
      });
      return {
        handled: true,
        text: `Captured in ${result.result.path}`,
        result,
      };
    }

    case "append": {
      const result = await service.appendToNote({
        path: command.path,
        content: command.content,
        source: "transport",
        ...(command.heading !== undefined ? { heading: command.heading } : {}),
      });
      return {
        handled: true,
        text: `Appended to ${result.result.path}`,
        result,
      };
    }

    case "summarize": {
      const result = await service.summarizeNote({
        path: command.path,
        source: "transport",
      });
      return {
        handled: true,
        text: `Summary created in ${result.result.path}`,
        result,
      };
    }

    case "unknown":
      return {
        handled: false,
        text: command.reason,
      };
  }
}
