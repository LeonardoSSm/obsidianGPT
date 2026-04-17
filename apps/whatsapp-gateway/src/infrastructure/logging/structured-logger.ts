import type { StructuredLogger } from "../../application/logger.js";

export class JsonConsoleLogger implements StructuredLogger {
  info(event: string, context: Record<string, unknown> = {}): void {
    console.info(format("info", event, context));
  }

  warn(event: string, context: Record<string, unknown> = {}): void {
    console.warn(format("warn", event, context));
  }

  error(event: string, context: Record<string, unknown> = {}): void {
    console.error(format("error", event, context));
  }
}

function format(
  level: "info" | "warn" | "error",
  event: string,
  context: Record<string, unknown>,
): string {
  return JSON.stringify({
    level,
    event,
    timestamp: new Date().toISOString(),
    ...context,
  });
}
