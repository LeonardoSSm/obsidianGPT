export interface LockManager {
  withLock<TResult>(
    key: string,
    operation: () => Promise<TResult>,
  ): Promise<TResult>;
}

export class InMemoryLockManager implements LockManager {
  private readonly queues = new Map<string, Promise<unknown>>();

  async withLock<TResult>(
    key: string,
    operation: () => Promise<TResult>,
  ): Promise<TResult> {
    const previous = this.queues.get(key) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = previous.catch(() => undefined).then(() => current);

    this.queues.set(key, queued);

    try {
      await previous.catch(() => undefined);
      return await operation();
    } finally {
      release();
      if (this.queues.get(key) === queued) {
        this.queues.delete(key);
      }
    }
  }
}
