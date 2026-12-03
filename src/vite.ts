import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Plugin, ViteDevServer } from "vite";
import JSON5 from "json5";

export interface ReScriptSvelteViteOptions {
    /** Additional arguments passed to `rescript build`. */
    buildArgs?: string[];
    /** Hide ReScript compiler output. Defaults to false. */
    silent?: boolean;
}

/** Configures Vite for embedded ReScript and owns ReScript rebuilds. */
export function rescriptSvelteVite(options: ReScriptSvelteViteOptions = {}): Plugin {
    let root: string;
    let cli: string;

    return {
        name: "svelte-rescript",
        enforce: "pre",
        config() {
            return {
                optimizeDeps: {
                    // Vite scans raw Svelte scripts before preprocessing and cannot parse ReScript.
                    noDiscovery: true,
                },
            };
        },
        async configResolved(config) {
            if (config.command === "serve" && "isPreview" in config && config.isPreview) return;
            root = config.root;
            cli = resolveReScriptCli(root);
            await runBuild(cli, root, options);
        },
        async configureServer(server) {
            await configureRebuilds(server, cli, root, options);
        },
    };
}

async function configureRebuilds(
    server: ViteDevServer,
    cli: string,
    root: string,
    options: ReScriptSvelteViteOptions,
): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    let building = false;
    let buildRequested = false;
    let hadError = false;

    const onFile = (file: string) => {
        if (!isReScriptInput(file)) return;
        clearTimeout(timer);
        timer = setTimeout(requestBuild, 50);
    };

    const requestBuild = () => {
        buildRequested = true;
        if (!building) void buildLoop();
    };

    const buildLoop = async () => {
        building = true;
        while (buildRequested) {
            buildRequested = false;
            try {
                await runBuild(cli, root, options);
                if (hadError) server.hot.send({ type: "full-reload" });
                hadError = false;
            } catch (error) {
                hadError = true;
                const message = error instanceof Error ? error.message : String(error);
                server.hot.send({ type: "error", err: { message, stack: message } });
            }
        }
        building = false;
    };

    server.watcher.add([...(await sourceDirectories(root)), join(root, "rescript.json")]);
    server.watcher.on("all", (_event, file) => onFile(file));
}

async function sourceDirectories(root: string): Promise<string[]> {
    const config = JSON5.parse<{ sources?: unknown }>(
        await readFile(join(root, "rescript.json"), "utf8"),
    );
    const sources = Array.isArray(config.sources) ? config.sources : [config.sources];
    const directories = sources.flatMap((source) => {
        if (typeof source === "string") return [source];
        if (
            source &&
            typeof source === "object" &&
            "dir" in source &&
            typeof source.dir === "string"
        ) {
            return [source.dir];
        }
        return [];
    });
    return [...new Set(directories.map((directory) => join(root, directory)))];
}

function isReScriptInput(file: string): boolean {
    return /(?:\.resi?|[/\\]rescript\.json)$/.test(file);
}

function resolveReScriptCli(root: string): string {
    const requireFromProject = createRequire(join(root, "package.json"));
    try {
        const packageJson = requireFromProject.resolve("rescript/package.json");
        return join(dirname(packageJson), "cli", "rescript.js");
    } catch {
        throw new Error(
            `Could not resolve "rescript" from ${root}. Install it in the Vite project.`,
        );
    }
}

async function runBuild(
    cli: string,
    root: string,
    options: ReScriptSvelteViteOptions,
): Promise<void> {
    const child = spawn(globalThis.process.execPath, [cli, "build", ...(options.buildArgs ?? [])], {
        cwd: root,
        env: { ...globalThis.process.env, FORCE_COLOR: "0" },
        stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    const onOutput = (chunk: Buffer | string) => {
        const text = chunk.toString();
        output += text;
        if (!options.silent) globalThis.process.stdout.write(`[svelte-rescript] ${text}`);
    };
    child.stdout?.on("data", onOutput);
    child.stderr?.on("data", onOutput);

    await new Promise<void>((resolve, reject) => {
        child.once("error", reject);
        child.once("exit", (code, signal) => {
            if (code === 0) resolve();
            else {
                const reason = signal ? `signal ${signal}` : `exit code ${code}`;
                reject(new Error(output.trim() || `ReScript build failed with ${reason}.`));
            }
        });
    });
}
