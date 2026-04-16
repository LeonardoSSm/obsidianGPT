import { describe, expect, it } from "vitest";
import { appendMarkdown, updateMarkdownSection } from "./sections.js";

describe("markdown sections", () => {
  it("appends markdown blocks with stable spacing", () => {
    expect(appendMarkdown("## Resumo\n\nTexto\n", "- Item")).toBe(
      "## Resumo\n\nTexto\n\n- Item\n",
    );
  });

  it("appends content inside an existing heading section", () => {
    const result = updateMarkdownSection({
      markdown: "## Resumo\n\nTexto\n\n## Tarefas\n\n- A\n\n## Links\n",
      heading: "Tarefas",
      mode: "append",
      content: "- B",
    });

    expect(result.found).toBe(true);
    expect(result.markdown).toContain("## Tarefas\n\n- A\n\n- B\n\n## Links");
  });

  it("prepends content inside an existing heading section", () => {
    const result = updateMarkdownSection({
      markdown: "## Tarefas\n\n- B\n",
      heading: "Tarefas",
      mode: "prepend",
      content: "- A",
    });

    expect(result.markdown).toBe("## Tarefas\n\n- A\n\n- B\n");
  });

  it("replaces content inside an existing heading section", () => {
    const result = updateMarkdownSection({
      markdown: "## Resumo\n\nVelho\n",
      heading: "Resumo",
      mode: "replace",
      content: "Novo",
    });

    expect(result.markdown).toBe("## Resumo\n\nNovo\n");
  });

  it("creates a missing heading section at the end", () => {
    const result = updateMarkdownSection({
      markdown: "## Resumo\n\nTexto\n",
      heading: "Links",
      mode: "append",
      content: "- [[MCP]]",
    });

    expect(result.found).toBe(false);
    expect(result.markdown).toContain("## Links\n\n- [[MCP]]");
  });
});
