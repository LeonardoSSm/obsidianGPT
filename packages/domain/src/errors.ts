export class BridgeError extends Error {
  readonly code: string;
  readonly details?: unknown;

  constructor(code: string, message: string, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}

export class PathPolicyError extends BridgeError {
  constructor(message: string, details?: unknown) {
    super("PATH_POLICY_ERROR", message, details);
  }
}

export class VaultOperationError extends BridgeError {
  constructor(message: string, details?: unknown) {
    super("VAULT_OPERATION_ERROR", message, details);
  }
}

export class MarkdownFormatError extends BridgeError {
  constructor(message: string, details?: unknown) {
    super("MARKDOWN_FORMAT_ERROR", message, details);
  }
}

export class TemplateRenderError extends BridgeError {
  constructor(message: string, details?: unknown) {
    super("TEMPLATE_RENDER_ERROR", message, details);
  }
}
