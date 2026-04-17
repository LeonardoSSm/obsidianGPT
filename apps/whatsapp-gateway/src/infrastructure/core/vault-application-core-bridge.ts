import type { VaultApplicationService } from "@obsidian-vault-bridge/application";
import type {
  AppendToNoteInput,
  CaptureMediaInput,
  CaptureTextInput,
  CoreBridgePort,
  CoreCommandResult,
  CreateNoteInput,
  SearchNotesInput,
  SummarizeInput,
} from "../../domain/types.js";

export class VaultApplicationCoreBridge implements CoreBridgePort {
  private readonly service: VaultApplicationService;

  constructor(service: VaultApplicationService) {
    this.service = service;
  }

  async captureText(input: CaptureTextInput): Promise<CoreCommandResult> {
    const result = await this.service.captureInbox({
      content: input.content,
      source: "transport",
      title: `WhatsApp ${input.messageId}`,
    });

    return {
      ok: true,
      message: `Capturado em ${result.result.path}`,
      details: result,
    };
  }

  async captureMedia(input: CaptureMediaInput): Promise<CoreCommandResult> {
    const metadata = [
      `kind: ${input.media.kind}`,
      ...(input.media.mimeType !== undefined
        ? [`mimeType: ${input.media.mimeType}`]
        : []),
      ...(input.media.fileName !== undefined
        ? [`fileName: ${input.media.fileName}`]
        : []),
      ...(input.media.sizeBytes !== undefined
        ? [`sizeBytes: ${input.media.sizeBytes}`]
        : []),
      ...(input.caption !== undefined ? [`caption: ${input.caption}`] : []),
    ].join("\n");
    const result = await this.service.captureInbox({
      content: `Media received from WhatsApp.\n\n${metadata}`,
      source: "transport",
      title: `WhatsApp media ${input.messageId}`,
    });

    return {
      ok: true,
      message: `Midia registrada em ${result.result.path}`,
      details: result,
    };
  }

  async searchNotes(input: SearchNotesInput): Promise<CoreCommandResult> {
    const results = await this.service.searchVault({
      query: input.query,
      limit: 5,
    });
    const summary =
      results.map((result) => result.title ?? result.path).join("\n") ||
      "Nenhuma nota encontrada.";

    return {
      ok: true,
      message: summary,
      details: results,
    };
  }

  async summarize(input: SummarizeInput): Promise<CoreCommandResult> {
    const result = await this.service.summarizeNote({
      path: input.path,
      source: "transport",
    });

    return {
      ok: true,
      message: `Resumo criado em ${result.result.path}`,
      details: result,
    };
  }

  async createNote(input: CreateNoteInput): Promise<CoreCommandResult> {
    const result = await this.service.createNoteFromTemplate({
      folder: "Inbox",
      title: input.title,
      template: "project-default",
      source: "transport",
      variables: {
        summary: `Criado via WhatsApp por ${input.sender}`,
      },
    });

    return {
      ok: true,
      message: `Nota criada em ${result.result.path}`,
      details: result,
    };
  }

  async appendToNote(input: AppendToNoteInput): Promise<CoreCommandResult> {
    const result = await this.service.appendToNote({
      path: input.path,
      content: input.content,
      source: "transport",
    });

    return {
      ok: true,
      message: `Conteudo adicionado em ${result.result.path}`,
      details: result,
    };
  }
}
