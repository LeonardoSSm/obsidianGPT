import { describe, expect, it } from "vitest";
import { searchNotes } from "./lexical-search.js";

describe("searchNotes", () => {
  it("scores filename, title, tags, headings and body", () => {
    const results = searchNotes({
      query: "obsidian bridge",
      documents: [
        {
          path: "Knowledge/MCP.md",
          frontmatter: {
            title: "MCP",
            tags: ["protocol"],
          },
          body: "## Resumo\n\nProtocol notes.",
        },
        {
          path: "Projects/Obsidian Bridge.md",
          frontmatter: {
            title: "Obsidian Bridge",
            tags: ["obsidian"],
          },
          body: "## Resumo\n\nLocal-first bridge.",
        },
      ],
    });

    expect(results[0]?.path).toBe("Projects/Obsidian Bridge.md");
    expect(results[0]?.score).toBeGreaterThan(0);
    expect(results[0]?.excerpt).toContain("Local");
  });

  it("filters by folder", () => {
    const results = searchNotes({
      query: "bridge",
      folder: "Knowledge",
      documents: [
        {
          path: "Knowledge/Bridge.md",
          frontmatter: {
            title: "Bridge",
          },
          body: "Knowledge bridge.",
        },
        {
          path: "Projects/Bridge.md",
          frontmatter: {
            title: "Bridge",
          },
          body: "Project bridge.",
        },
      ],
    });

    expect(results.map((result) => result.path)).toEqual([
      "Knowledge/Bridge.md",
    ]);
  });
});
