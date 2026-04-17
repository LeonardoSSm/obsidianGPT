export interface StructuredLogger {
  info(event: string, context?: Record<string, unknown>): void;
  warn(event: string, context?: Record<string, unknown>): void;
  error(event: string, context?: Record<string, unknown>): void;
}

export class NoopStructuredLogger implements StructuredLogger {
  info(): void {}
  warn(): void {}
  error(): void {}
}
