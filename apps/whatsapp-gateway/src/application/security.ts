export interface MessageAuthorizer {
  authorize(sender: string): Promise<boolean>;
}

export class AllowlistAuthorizer implements MessageAuthorizer {
  private readonly restrictedMode: boolean;
  private readonly allowedSenders: Set<string>;

  constructor(options: { restrictedMode: boolean; allowedSenders: string[] }) {
    this.restrictedMode = options.restrictedMode;
    this.allowedSenders = new Set(options.allowedSenders);
  }

  async authorize(sender: string): Promise<boolean> {
    if (!this.restrictedMode) {
      return true;
    }

    return this.allowedSenders.has(sender);
  }
}

export interface SenderRateLimiter {
  consume(sender: string): boolean;
}

export class InMemorySenderRateLimiter implements SenderRateLimiter {
  private readonly maxMessages: number;
  private readonly windowMs: number;
  private readonly clock: () => number;
  private readonly buckets = new Map<
    string,
    { count: number; resetAt: number }
  >();

  constructor(options: {
    maxMessages: number;
    windowMs: number;
    clock?: () => number;
  }) {
    this.maxMessages = options.maxMessages;
    this.windowMs = options.windowMs;
    this.clock = options.clock ?? Date.now;
  }

  consume(sender: string): boolean {
    const now = this.clock();
    const bucket = this.buckets.get(sender);

    if (bucket === undefined || bucket.resetAt <= now) {
      this.buckets.set(sender, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return true;
    }

    if (bucket.count >= this.maxMessages) {
      return false;
    }

    bucket.count += 1;
    return true;
  }
}
