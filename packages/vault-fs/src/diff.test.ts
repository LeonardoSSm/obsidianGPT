import { describe, expect, it } from "vitest";
import { buildTextDiff } from "./diff.js";

describe("buildTextDiff", () => {
  it("builds a readable line diff", () => {
    const diff = buildTextDiff("Note.md", "A\nB\n", "A\nC\n");

    expect(diff).toContain("--- Note.md");
    expect(diff).toContain("-B");
    expect(diff).toContain("+C");
  });
});
