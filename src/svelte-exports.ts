const exportDirective = /^\s*\/\/\s*@svelte-export\s+(.+?)\s*$/;
const identifier = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function findSvelteExports(content: string): string[] {
    const exports = new Set<string>();
    for (const line of content.split("\n")) {
        if (!line.includes("@svelte-export")) continue;
        const match = exportDirective.exec(line);
        const names =
            match?.[1]
                ?.split(",")
                .map((name) => name.trim())
                .filter(Boolean) ?? [];
        if (names.length === 0 || names.some((name) => !identifier.test(name))) {
            throw new Error(
                "Invalid export directive. Expected: // @svelte-export name, otherName",
            );
        }
        for (const name of names) exports.add(name);
    }
    return [...exports];
}
