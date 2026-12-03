const componentImport =
    /^\s*\/\/\s*@svelte-component\s+([A-Z][A-Za-z0-9_$]*)\s+from\s+(["'])([^"'`\r\n]+)\2\s*$/;

/** Expands component import directives into raw ESM imports understood by ReScript. */
export function expandComponentImports(content: string): string {
    return content
        .split("\n")
        .map((line) => {
            if (!line.includes("@svelte-component")) return line;
            const match = componentImport.exec(line);
            if (!match) {
                throw new Error(
                    'Invalid component import. Expected: // @svelte-component ComponentName from "./Component.svelte"',
                );
            }
            const [, name, , source] = match;
            return `%%raw(\`import ${name} from ${JSON.stringify(source)};\`)`;
        })
        .join("\n");
}
