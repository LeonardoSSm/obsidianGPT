import { describe, expect, it } from "vitest";
import { parseMarkdownNote, renderMarkdownNote } from "./frontmatter.js";

describe("frontmatter engine", () => {
  it("parses frontmatter and markdown body", () => {
    const parsed = parseMarkdownNote(`---
id: note-1
title: Test Note
type: note
tags:
  - test
---

## Resumo

Body`);

    expect(parsed.frontmatter).toEqual({
      id: "note-1",
      title: "Test Note",
      type: "note",
      tags: ["test"],
    });
    expect(parsed.body).toContain("## Resumo");
  });

  it("renders markdown notes with stable frontmatter", () => {
    const rendered = renderMarkdownNote(
      {
        id: "note-1",
        title: "Test Note",
        type: "note",
        tags: ["test"],
      },
      "## Resumo\n\nBody",
    );

    expect(rendered).toContain("title: Test Note");
    expect(rendered).toContain("tags:\n  - test");
    expect(rendered).toContain("## Resumo");
  });
});
