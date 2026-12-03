import { existsSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { parse } from "acorn";

type Node = {
    type: string;
    start: number;
    end: number;
    source?: { value?: unknown; start: number; end: number };
    specifiers?: Array<{ local: { name: string }; exported: { name: string } }>;
};

export function transformCompilerOutput(
    code: string,
    generatedFile: string,
    componentFile: string,
    preserveExports: boolean,
    selectedExports: string[] = [],
): string {
    const program = parse(code, { ecmaVersion: "latest", sourceType: "module" });
    const edits: Array<{ start: number; end: number; text: string }> = [];
    const compilerExports = new Map<string, string>();

    for (const statement of program.body as Node[]) {
        if (statement.type === "ExportNamedDeclaration") {
            for (const specifier of statement.specifiers ?? []) {
                compilerExports.set(specifier.exported.name, specifier.local.name);
            }
            if (!preserveExports || selectedExports.length > 0) {
                edits.push({ start: statement.start, end: statement.end, text: "" });
                continue;
            }
        }
        if (statement.type !== "ImportDeclaration" || typeof statement.source?.value !== "string")
            continue;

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

    let result = edits
        .sort((a, b) => b.start - a.start)
        .reduce(
            (output, edit) => output.slice(0, edit.start) + edit.text + output.slice(edit.end),
            code,
        );

    if (selectedExports.length > 0) {
        const missing = selectedExports.filter((name) => !compilerExports.has(name));
        if (missing.length > 0) {
            throw new Error(
                `Svelte export${missing.length === 1 ? "" : "s"} not found in ReScript output: ${missing.join(", ")}`,
            );
        }
        const specifiers = selectedExports.map((name) => {
            const local = compilerExports.get(name)!;
            return local === name ? name : `${local} as ${name}`;
        });
        result += `\nexport { ${specifiers.join(", ")} };\n`;
    }

    return result;
}
