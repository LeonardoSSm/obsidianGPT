export function buildTextDiff(
  path: string,
  beforeContent: string,
  afterContent: string,
): string {
  if (beforeContent === afterContent) {
    return `--- ${path}\n+++ ${path}\n`;
  }

  const beforeLines = beforeContent.replace(/\r\n/g, "\n").split("\n");
  const afterLines = afterContent.replace(/\r\n/g, "\n").split("\n");
  const max = Math.max(beforeLines.length, afterLines.length);
  const lines = [`--- ${path}`, `+++ ${path}`];

  for (let index = 0; index < max; index += 1) {
    const before = beforeLines[index];
    const after = afterLines[index];

    if (before === after) {
      if (before !== undefined && before.trim().length > 0) {
        lines.push(` ${before}`);
      }
      continue;
    }

    if (before !== undefined) {
      lines.push(`-${before}`);
    }

    if (after !== undefined) {
      lines.push(`+${after}`);
    }
  }

  return lines.slice(0, 400).join("\n");
}
