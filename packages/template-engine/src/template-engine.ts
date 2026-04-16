import { TemplateRenderError } from "@obsidian-vault-bridge/domain";

export type TemplateVariableValue = string | number | boolean | null;
export type TemplateVariables = Record<string, TemplateVariableValue>;

export interface RenderTemplateInput {
  template: string;
  variables: TemplateVariables;
}

export interface RenderTemplateResult {
  content: string;
  usedVariables: string[];
}

const PLACEHOLDER_PATTERN = /\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/gu;

export function extractTemplatePlaceholders(template: string): string[] {
  const found = new Set<string>();

  for (const match of template.matchAll(PLACEHOLDER_PATTERN)) {
    const name = match[1];
    if (name !== undefined) {
      found.add(name);
    }
  }

  return [...found].sort();
}

export function renderTemplate(
  input: RenderTemplateInput,
): RenderTemplateResult {
  const placeholders = extractTemplatePlaceholders(input.template);
  const missing = placeholders.filter(
    (placeholder) => !(placeholder in input.variables),
  );

  if (missing.length > 0) {
    throw new TemplateRenderError("Template variables are missing", {
      missing,
    });
  }

  const usedVariables = new Set<string>();
  const content = input.template.replaceAll(
    PLACEHOLDER_PATTERN,
    (_match, rawName: string) => {
      usedVariables.add(rawName);
      return stringifyTemplateValue(input.variables[rawName]);
    },
  );

  return {
    content,
    usedVariables: [...usedVariables].sort(),
  };
}

function stringifyTemplateValue(
  value: TemplateVariableValue | undefined,
): string {
  if (value === undefined) {
    throw new TemplateRenderError("Template variable is undefined");
  }

  if (value === null) {
    return "";
  }

  return String(value);
}
