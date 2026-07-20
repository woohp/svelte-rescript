import { existsSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { parse } from "acorn";

type Node = {
  type: string;
  start: number;
  end: number;
  source?: { value?: unknown; start: number; end: number };
};

export function transformCompilerOutput(
  code: string,
  generatedFile: string,
  componentFile: string,
  preserveExports: boolean,
): string {
  const program = parse(code, { ecmaVersion: "latest", sourceType: "module" });
  const edits: Array<{ start: number; end: number; text: string }> = [];

  for (const statement of program.body as Node[]) {
    if (!preserveExports && statement.type === "ExportNamedDeclaration") {
      edits.push({ start: statement.start, end: statement.end, text: "" });
      continue;
    }
    if (statement.type !== "ImportDeclaration" || typeof statement.source?.value !== "string") continue;

    const specifier = statement.source.value;
    if (!specifier.startsWith(".")) continue;
    const generatedTarget = resolve(dirname(generatedFile), specifier);
    if (!existsSync(generatedTarget)) continue;

    let rewritten = relative(dirname(componentFile), generatedTarget).split(sep).join("/");
    if (!rewritten.startsWith(".")) rewritten = `./${rewritten}`;
    edits.push({
      start: statement.source.start,
      end: statement.source.end,
      text: JSON.stringify(rewritten),
    });
  }

  return edits
    .sort((a, b) => b.start - a.start)
    .reduce((result, edit) => result.slice(0, edit.start) + edit.text + result.slice(edit.end), code);
}
