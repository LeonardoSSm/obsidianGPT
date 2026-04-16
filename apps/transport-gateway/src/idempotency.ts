export class InMemoryMessageDeduper {
  private readonly seen = new Set<string>();

  shouldProcess(messageId: string): boolean {
    if (this.seen.has(messageId)) {
      return false;
    }

    this.seen.add(messageId);
    return true;
  }
}
