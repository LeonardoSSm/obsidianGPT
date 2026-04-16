import { describe, expect, it } from "vitest";
import { TemplateRenderError } from "@obsidian-vault-bridge/domain";
import {
  extractTemplatePlaceholders,
  renderTemplate,
} from "./template-engine.js";

describe("template-engine", () => {
  it("extracts unique placeholders", () => {
    expect(
      extractTemplatePlaceholders(
        "Hello {{ name }}. Project: {{project}} {{name}}",
      ),
    ).toEqual(["name", "project"]);
  });

  it("renders templates with provided variables", () => {
    const result = renderTemplate({
      template: "## Resumo\n\n{{summary}}\n\nOwner: {{ owner }}",
      variables: {
        summary: "Local-first bridge",
        owner: "Leonardo",
      },
    });

    expect(result.content).toContain("Local-first bridge");
    expect(result.content).toContain("Owner: Leonardo");
    expect(result.usedVariables).toEqual(["owner", "summary"]);
  });

  it("rejects missing variables", () => {
    expect(() =>
      renderTemplate({
        template: "Hello {{name}}",
        variables: {},
      }),
    ).toThrow(TemplateRenderError);
  });
});
