import readline from "node:readline";
import type { Writable, Readable } from "node:stream";
import type { VaultApplicationService } from "@obsidian-vault-bridge/application";
import { handleJsonRpcRequest, parseJsonRpcLine } from "./json-rpc.js";

export interface StdioMcpServerOptions {
  input?: Readable;
  output?: Writable;
  errorOutput?: Writable;
}

export function startStdioMcpServer(
  service: VaultApplicationService,
  options: StdioMcpServerOptions = {},
): readline.Interface {
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const errorOutput = options.errorOutput ?? process.stderr;
  const lines = readline.createInterface({
    input,
    crlfDelay: Infinity,
  });

  lines.on("line", (line) => {
    void handleLine(service, line, output, errorOutput);
  });

  return lines;
}

async function handleLine(
  service: VaultApplicationService,
  line: string,
  output: Writable,
  errorOutput: Writable,
): Promise<void> {
  if (line.trim().length === 0) {
    return;
  }

  try {
    const response = await handleJsonRpcRequest(
      service,
      parseJsonRpcLine(line),
    );
    if (response !== undefined) {
      output.write(`${JSON.stringify(response)}\n`);
    }
  } catch (error) {
    errorOutput.write(
      `${error instanceof Error ? error.message : String(error)}\n`,
    );
  }
}
