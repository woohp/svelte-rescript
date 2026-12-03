export interface ContentPosition {
    lineOffset: number;
    columnOffset: number;
}

export function rewriteDiagnostic(
    message: string,
    generatedDirectory: string,
    componentFile: string,
    position: ContentPosition,
): string {
    const cleanMessage = message.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, "");
    const generatedSource = `${escapeRegExp(generatedDirectory)}[/\\\\]SvelteRes[0-9a-f]+\\.res`;
    const locationPattern = new RegExp(`${generatedSource}:([0-9]+):([0-9]+)(?:-([0-9]+))?`, "g");
    const linePattern = new RegExp(`${generatedSource}:([0-9]+):`, "g");

    return cleanMessage
        .replace(
            locationPattern,
            (_match, lineText: string, startText: string, endText?: string) => {
                const sourceLine = Number(lineText);
                const columnOffset = sourceLine === 1 ? position.columnOffset : 0;
                const start = Number(startText) + columnOffset;
                const end = endText ? `-${Number(endText) + columnOffset}` : "";
                return `${componentFile}:${sourceLine + position.lineOffset}:${start}${end}`;
            },
        )
        .replace(
            linePattern,
            (_match, lineText: string) =>
                `${componentFile}:${Number(lineText) + position.lineOffset}:`,
        )
        .replace(new RegExp(generatedSource, "g"), componentFile);
}

export function contentPosition(
    markup: string,
    content: string,
    moduleScript: boolean,
): ContentPosition {
    const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
    for (const match of markup.matchAll(scriptPattern)) {
        if (match[2] !== content) continue;
        const attributes = match[1] ?? "";
        const isModule =
            /(?:^|\s)module(?:\s|=|$)/i.test(attributes) ||
            /\bcontext\s*=\s*(["'])module\1/i.test(attributes);
        if (isModule !== moduleScript) continue;
        const openingTagEnd = match[0].indexOf(">");
        return positionAt(markup, (match.index ?? 0) + openingTagEnd + 1);
    }

    const index = markup.indexOf(content);
    return positionAt(markup, index < 0 ? 0 : index);
}

function positionAt(markup: string, index: number): ContentPosition {
    const preceding = markup.slice(0, index);
    const lastNewline = preceding.lastIndexOf("\n");
    return {
        lineOffset: preceding.split("\n").length - 1,
        columnOffset: index - lastNewline - 1,
    };
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
