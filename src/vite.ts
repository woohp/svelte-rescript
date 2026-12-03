import { join, sep } from "node:path";
import type { Logger, Plugin, ViteDevServer } from "vite";
import { buildProject, type BuildResult } from "./build.js";
import { formatBuildOutput, pruneComponent, syncProject } from "./generated.js";
import { findProject, type ReScriptProject } from "./project.js";

export interface ReScriptSvelteViteOptions {
    /** Hide output of successful ReScript builds. Errors are always shown. Defaults to false. */
    silent?: boolean;
}

/** Configures Vite for embedded ReScript and owns ReScript rebuilds. */
export function rescriptSvelteVite(options: ReScriptSvelteViteOptions = {}): Plugin {
    let project: ReScriptProject | undefined;
    let logger: Logger;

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
            if ("isPreview" in config && config.isPreview) return;
            logger = config.logger;
            project = await findProject(config.root);
            await syncProject(project);
            const result = await buildProject(project);
            report(project, result, logger, options);
            // The dev server starts anyway so the overlay can show errors until they are fixed.
            if (!result.ok && config.command === "build")
                throw new Error(formatBuildOutput(project, result.output));
        },
        configureServer(server) {
            if (project) watchSources(server, project, logger, options);
        },
    };
}

function watchSources(
    server: ViteDevServer,
    project: ReScriptProject,
    logger: Logger,
    options: ReScriptSvelteViteOptions,
): void {
    let timer: NodeJS.Timeout | undefined;
    let hadError = false;

    const rebuild = async () => {
        try {
            const result = await buildProject(project);
            report(project, result, logger, options);
            if (!result.ok) throw new Error(formatBuildOutput(project, result.output));
            if (hadError) server.hot.send({ type: "full-reload" });
            hadError = false;
        } catch (error) {
            hadError = true;
            const message = error instanceof Error ? error.message : String(error);
            server.hot.send({ type: "error", err: { message, stack: "" } });
        }
    };

    server.watcher.add(
        project.sourceDirectories.filter((directory) => directory !== project.generatedDirectory),
    );
    server.watcher.add(join(project.root, "rescript.json"));
    server.watcher.on("all", (_event, file) => {
        if (file.startsWith(project.generatedDirectory + sep)) return;
        if (file.endsWith(".svelte")) {
            // The preprocessor writes generated modules; only removals happen here.
            pruneComponent(project, file).catch((error: unknown) => logger.error(String(error)));
            return;
        }
        if (!/(?:\.resi?|[/\\]rescript\.json)$/.test(file)) return;
        clearTimeout(timer);
        timer = setTimeout(() => void rebuild(), 50);
    });
}

function report(
    project: ReScriptProject,
    result: BuildResult,
    logger: Logger,
    options: ReScriptSvelteViteOptions,
): void {
    const output = formatBuildOutput(project, result.output);
    if (!result.ok) logger.error(`[svelte-rescript] ${output}`);
    else if (!options.silent && output) logger.info(`[svelte-rescript] ${output}`);
}
