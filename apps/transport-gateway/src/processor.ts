import { executeTransportCommand } from "./executor.js";
import type { FileTransportQueue, TransportJob } from "./file-queue.js";
import { parseTransportCommand } from "./command-parser.js";
import type { OutboundTransportMessage, TransportProvider } from "./types.js";
import type { VaultApplicationService } from "@obsidian-vault-bridge/application";

export interface ProcessTransportQueueOptions {
  queue: FileTransportQueue;
  provider: TransportProvider;
  service: VaultApplicationService;
  maxJobs?: number;
}

export interface ProcessTransportQueueResult {
  processed: number;
  completed: number;
  failed: number;
}

export async function processTransportQueue(
  options: ProcessTransportQueueOptions,
): Promise<ProcessTransportQueueResult> {
  const maxJobs = options.maxJobs ?? 10;
  const result: ProcessTransportQueueResult = {
    processed: 0,
    completed: 0,
    failed: 0,
  };

  for (let index = 0; index < maxJobs; index += 1) {
    const job = await options.queue.nextPending();
    if (job === undefined) {
      break;
    }

    result.processed += 1;

    try {
      const response = await executeTransportCommand(
        options.service,
        parseTransportCommand(job.message.text),
      );
      await options.provider.sendMessage(toOutboundMessage(job, response.text));
      await options.queue.complete(job.id);
      result.completed += 1;
    } catch (error) {
      await options.queue.fail(job.id, error);
      result.failed += 1;
    }
  }

  return result;
}

function toOutboundMessage(
  job: TransportJob,
  text: string,
): OutboundTransportMessage {
  return {
    recipient: job.message.sender,
    text,
  };
}
