export interface ContentPosition {
    lineOffset: number;
    columnOffset: number;
}

export interface EmbeddedScript {
    content: string;
    moduleScript: boolean;
    /** Where `content` starts in the component. */
    position: ContentPosition;
}

type Attributes = Record<string, string | boolean>;

const scriptPattern = /<!--[\s\S]*?-->|<script(\s[^>]*)?>([\s\S]*?)<\/script\s*>/g;
const attributePattern = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

/** Finds `<script lang="res">` blocks in component source, skipping HTML comments. */
export function findEmbeddedScripts(markup: string): EmbeddedScript[] {
    const scripts: EmbeddedScript[] = [];
    for (const match of markup.matchAll(scriptPattern)) {
        if (match[0].startsWith("<!--")) continue;
        const attributes = parseAttributes(match[1] ?? "");
        if (!isReScript(attributes)) continue;
        scripts.push({
            content: match[2] ?? "",
            moduleScript: isModuleScript(attributes),
            position: positionAt(markup, match.index + match[0].indexOf(">") + 1),
        });
    }
    return scripts;
}

/** Locates script content that Svelte handed to the preprocessor. */
export function contentPosition(
    markup: string,
    content: string,
    moduleScript: boolean,
): ContentPosition {
    const script = findEmbeddedScripts(markup).find(
        (candidate) => candidate.content === content && candidate.moduleScript === moduleScript,
    );
    return script?.position ?? positionAt(markup, Math.max(markup.indexOf(content), 0));
}

export function isReScript(attributes: Attributes): boolean {
    return attributes.lang === "res" || attributes.lang === "rescript";
}

export function isModuleScript(attributes: Attributes): boolean {
    return attributes.module === true || attributes.context === "module";
}

function parseAttributes(source: string): Attributes {
    const attributes: Attributes = {};
    for (const [, name, ...values] of source.matchAll(attributePattern)) {
        if (name) attributes[name] = values.find((value) => value !== undefined) ?? true;
    }
    return attributes;
}

function positionAt(markup: string, index: number): ContentPosition {
    const preceding = markup.slice(0, index);
    const lastNewline = preceding.lastIndexOf("\n");
    return {
        lineOffset: preceding.split("\n").length - 1,
        columnOffset: index - lastNewline - 1,
    };
}
