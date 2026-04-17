import type { VaultApplicationService } from "@obsidian-vault-bridge/application";

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties: false;
  };
}

export type McpToolName =
  | "capture_in_inbox"
  | "create_note_from_template"
  | "append_to_note"
  | "update_note_section"
  | "read_note"
  | "search_notes"
  | "link_notes"
  | "summarize_note"
  | "create_folder"
  | "suggest_links"
  | "move_note_to_trash";

export function createMcpToolDefinitions(): McpToolDefinition[] {
  return [
    tool("capture_in_inbox", "Capture text into Inbox", ["content"], {
      content: stringSchema(),
      title: stringSchema(),
      dryRun: booleanSchema(),
    }),
    tool(
      "create_note_from_template",
      "Create a note from a vault template",
      ["folder", "title", "template"],
      {
        folder: stringSchema(),
        title: stringSchema(),
        template: stringSchema(),
        dryRun: booleanSchema(),
      },
    ),
    tool("append_to_note", "Append content to a note", ["path", "content"], {
      path: stringSchema(),
      content: stringSchema(),
      heading: stringSchema(),
      dryRun: booleanSchema(),
    }),
    tool(
      "update_note_section",
      "Update a note section by heading",
      ["path", "heading", "mode", "content"],
      {
        path: stringSchema(),
        heading: stringSchema(),
        mode: {
          type: "string",
          enum: ["replace", "append", "prepend"],
        },
        content: stringSchema(),
        dryRun: booleanSchema(),
      },
    ),
    tool("read_note", "Read a note by path", ["path"], {
      path: stringSchema(),
    }),
    tool("search_notes", "Search notes lexically", ["query"], {
      query: stringSchema(),
      folder: stringSchema(),
      limit: {
        type: "number",
      },
    }),
    tool(
      "link_notes",
      "Create a wikilink between notes",
      ["sourcePath", "targetPath"],
      {
        sourcePath: stringSchema(),
        targetPath: stringSchema(),
        heading: stringSchema(),
        dryRun: booleanSchema(),
      },
    ),
    tool("summarize_note", "Create a summary note", ["path"], {
      path: stringSchema(),
      targetFolder: stringSchema(),
      dryRun: booleanSchema(),
    }),
    tool("create_folder", "Create a folder in the vault", ["path"], {
      path: stringSchema(),
      dryRun: booleanSchema(),
    }),
    tool("suggest_links", "Suggest related notes", ["path"], {
      path: stringSchema(),
      limit: {
        type: "number",
      },
    }),
    tool("move_note_to_trash", "Move a note to logical trash", ["path"], {
      path: stringSchema(),
      dryRun: booleanSchema(),
      confirmationToken: stringSchema(),
    }),
  ];
}

export async function executeMcpTool(
  service: VaultApplicationService,
  name: McpToolName,
  input: Record<string, unknown>,
): Promise<unknown> {
  switch (name) {
    case "capture_in_inbox":
      return service.captureInbox({
        content: requiredString(input, "content"),
        source: "chatgpt",
        ...optionalString(input, "title"),
        ...optionalBoolean(input, "dryRun"),
      });
    case "create_note_from_template":
      return service.createNoteFromTemplate({
        folder: requiredString(input, "folder"),
        title: requiredString(input, "title"),
        template: requiredString(input, "template"),
        source: "chatgpt",
        ...optionalBoolean(input, "dryRun"),
      });
    case "append_to_note":
      return service.appendToNote({
        path: requiredString(input, "path"),
        content: requiredString(input, "content"),
        source: "chatgpt",
        ...optionalString(input, "heading"),
        ...optionalBoolean(input, "dryRun"),
      });
    case "update_note_section":
      return service.updateNoteSection({
        path: requiredString(input, "path"),
        heading: requiredString(input, "heading"),
        mode: requiredMode(input, "mode"),
        content: requiredString(input, "content"),
        source: "chatgpt",
        ...optionalBoolean(input, "dryRun"),
      });
    case "read_note":
      return service.readNote(requiredString(input, "path"));
    case "search_notes":
      return service.searchVault({
        query: requiredString(input, "query"),
        ...optionalString(input, "folder"),
        ...optionalNumber(input, "limit"),
      });
    case "link_notes":
      return service.linkNote({
        sourcePath: requiredString(input, "sourcePath"),
        targetPath: requiredString(input, "targetPath"),
        source: "chatgpt",
        ...optionalString(input, "heading"),
        ...optionalBoolean(input, "dryRun"),
      });
    case "summarize_note":
      return service.summarizeNote({
        path: requiredString(input, "path"),
        source: "chatgpt",
        ...optionalString(input, "targetFolder"),
        ...optionalBoolean(input, "dryRun"),
      });
    case "create_folder":
      return service.createFolder({
        path: requiredString(input, "path"),
        source: "chatgpt",
        ...optionalBoolean(input, "dryRun"),
      });
    case "suggest_links":
      return service.suggestLinks({
        path: requiredString(input, "path"),
        ...optionalNumber(input, "limit"),
      });
    case "move_note_to_trash":
      return service.moveNoteToTrash({
        path: requiredString(input, "path"),
        source: "chatgpt",
        ...optionalBoolean(input, "dryRun"),
        ...optionalString(input, "confirmationToken"),
      });
  }
}

function tool(
  name: McpToolName,
  description: string,
  required: string[],
  properties: Record<string, unknown>,
): McpToolDefinition {
  return {
    name,
    description,
    inputSchema: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
  };
}

function stringSchema() {
  return {
    type: "string",
  };
}

function booleanSchema() {
  return {
    type: "boolean",
  };
}

function requiredString(input: Record<string, unknown>, key: string): string {
  const value = input[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Tool field "${key}" must be a non-empty string`);
  }

  return value;
}

function optionalString(
  input: Record<string, unknown>,
  key: string,
): Record<string, string> {
  const value = input[key];
  if (value === undefined) {
    return {};
  }

  if (typeof value !== "string") {
    throw new Error(`Tool field "${key}" must be a string`);
  }

  return { [key]: value };
}

function optionalBoolean(
  input: Record<string, unknown>,
  key: string,
): Record<string, boolean> {
  const value = input[key];
  if (value === undefined) {
    return {};
  }

  if (typeof value !== "boolean") {
    throw new Error(`Tool field "${key}" must be a boolean`);
  }

  return { [key]: value };
}

function optionalNumber(
  input: Record<string, unknown>,
  key: string,
): Record<string, number> {
  const value = input[key];
  if (value === undefined) {
    return {};
  }

  if (typeof value !== "number") {
    throw new Error(`Tool field "${key}" must be a number`);
  }

  return { [key]: value };
}

function requiredMode(
  input: Record<string, unknown>,
  key: string,
): "replace" | "append" | "prepend" {
  const value = requiredString(input, key);
  if (value !== "replace" && value !== "append" && value !== "prepend") {
    throw new Error(`Tool field "${key}" must be replace, append or prepend`);
  }

  return value;
}
