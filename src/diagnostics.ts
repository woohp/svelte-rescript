export function rewriteDiagnostic(
  message: string,
  generatedDirectory: string,
  componentFile: string,
  scriptLineOffset: number,
): string {
  const cleanMessage = message.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, "");
  const generatedSource = `${escapeRegExp(generatedDirectory)}[/\\\\]SvelteRes[0-9a-f]+\\.res`;
  const sourcePattern = new RegExp(`${generatedSource}:([0-9]+):`, "g");
  return cleanMessage
    .replace(sourcePattern, (_match, line: string) =>
      `${componentFile}:${Number(line) + scriptLineOffset}:`,
    )
    .replace(new RegExp(generatedSource, "g"), componentFile);
}

export function contentLineOffset(markup: string, content: string): number {
  const index = markup.indexOf(content);
  if (index < 0) return 0;
  return markup.slice(0, index).split("\n").length - 1;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
