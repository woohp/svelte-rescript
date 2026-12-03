import { access, readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import JSON5 from "json5";

export const generatedDirectoryName = ".svelte-rescript";

export interface ReScriptProject {
    root: string;
    /** Path to the project's `rescript` CLI entry point. */
    cli: string;
    sourceDirectories: string[];
    generatedDirectory: string;
    /** Suffix of in-source JavaScript output, such as `.res.js`. */
    suffix: string;
}

interface ReScriptConfig {
    sources?: unknown;
    suffix?: unknown;
    "package-specs"?: unknown;
}

/** Finds the ReScript project containing `start` and checks the settings svelte-rescript relies on. */
export async function findProject(start: string): Promise<ReScriptProject> {
    const root = await findProjectRoot(resolve(start));
    const configPath = join(root, "rescript.json");
    const config = await readConfig(configPath);
    const sourceDirectories = sourceDirectoriesOf(root, config.sources);
    const generatedDirectory = join(root, generatedDirectoryName);

    if (!sourceDirectories.includes(generatedDirectory)) {
        throw new Error(`Add "${generatedDirectoryName}" to "sources" in ${configPath}.`);
    }

    return {
        root,
        cli: resolveReScriptCli(root),
        sourceDirectories,
        generatedDirectory,
        suffix: outputSuffix(config, configPath),
    };
}

async function findProjectRoot(start: string): Promise<string> {
    let directory = await realpath(start);
    while (true) {
        try {
            await access(join(directory, "rescript.json"));
            return directory;
        } catch {
            const parent = dirname(directory);
            if (parent === directory) throw new Error(`No rescript.json found from ${start}.`);
            directory = parent;
        }
    }
}

async function readConfig(path: string): Promise<ReScriptConfig> {
    try {
        return JSON5.parse<ReScriptConfig>(await readFile(path, "utf8"));
    } catch (error) {
        throw new Error(
            `Could not parse ${path}: ${error instanceof Error ? error.message : String(error)}`,
        );
    }
}

function sourceDirectoriesOf(root: string, sources: unknown): string[] {
    const directories = [sources].flat().flatMap((source) => {
        if (typeof source === "string") return [source];
        if (isRecord(source) && typeof source.dir === "string") return [source.dir];
        return [];
    });
    return [...new Set(directories.map((directory) => join(root, directory)))];
}

function outputSuffix(config: ReScriptConfig, configPath: string): string {
    const spec: unknown = [config["package-specs"]].flat()[0];
    if (
        !isRecord(spec) ||
        spec["in-source"] !== true ||
        (spec.module !== "esmodule" && spec.module !== "es6")
    ) {
        throw new Error(
            `svelte-rescript needs "package-specs": {"module": "esmodule", "in-source": true} in ${configPath}.`,
        );
    }
    if (typeof spec.suffix === "string") return spec.suffix;
    return typeof config.suffix === "string" ? config.suffix : ".js";
}

function resolveReScriptCli(root: string): string {
    try {
        const packageJson = createRequire(join(root, "package.json")).resolve(
            "rescript/package.json",
        );
        return join(dirname(packageJson), "cli", "rescript.js");
    } catch {
        throw new Error(
            `Could not resolve "rescript" from ${root}. Install it in the consuming project.`,
        );
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}
