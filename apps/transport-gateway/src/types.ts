export interface TransportProvider {
  verifyInbound(request: unknown): Promise<boolean>;
  parseInboundMessage(request: unknown): Promise<TransportMessage[]>;
  sendMessage(output: OutboundTransportMessage): Promise<void>;
}

export interface TransportMessage {
  id: string;
  sender: string;
  text: string;
  receivedAt: string;
}

export interface OutboundTransportMessage {
  recipient: string;
  text: string;
}

export type ParsedTransportCommand =
  | {
      kind: "capture";
      content: string;
    }
  | {
      kind: "summarize";
      path: string;
    }
  | {
      kind: "append";
      path: string;
      heading?: string;
      content: string;
    }
  | {
      kind: "unknown";
      reason: string;
    };
