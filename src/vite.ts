import { join, sep } from "node:path";
import type { Logger, Plugin, ViteDevServer } from "vite";
import { buildProject, type BuildResult } from "./build.js";
import { formatBuildOutput, pruneComponent, syncProject } from "./generated.js";
import { findProject, type ReScriptProject } from "./project.js";

/** Configures Vite for embedded ReScript and owns ReScript rebuilds. */
export function rescriptSvelteVite(): Plugin {
    let isPreview = false;
    let project: ReScriptProject | undefined;

    return {
        name: "svelte-rescript",
        config(_config, env) {
            // Vite exposes this only here, not on the resolved config.
            isPreview = env.isPreview === true;
            return {
                optimizeDeps: {
                    // Vite scans raw Svelte scripts before preprocessing and cannot parse ReScript.
                    noDiscovery: true,
                },
            };
        },
        async configResolved(config) {
            if (isPreview) return;
            project = await findProject(config.root);
            await syncProject(project);
            const result = await buildProject(project);
            // A production build stops here. The dev server starts anyway so the overlay can
            // show errors until they are fixed.
            if (!result.ok && config.command === "build") {
                throw new Error(formatBuildOutput(result.output));
            }
            report(config.logger, result);
        },
        configureServer(server) {
            if (project) watchSources(server, project);
        },
    };
}

function watchSources(server: ViteDevServer, project: ReScriptProject): void {
    const { logger } = server.config;
    const config = join(project.root, "rescript.json");
    let timer: NodeJS.Timeout | undefined;
    let hadError = false;

    const rebuild = async () => {
        try {
            const result = await buildProject(project);
            report(logger, result);
            if (!result.ok) throw new Error(formatBuildOutput(result.output));
            if (hadError) server.hot.send({ type: "full-reload" });
            hadError = false;
        } catch (error) {
            hadError = true;
            const message = error instanceof Error ? error.message : String(error);
            server.hot.send({ type: "error", err: { message, stack: "" } });
        }
    };

    // The preprocessor builds for generated modules. ReScript also copies sources into
    // lib/, so react only to files in the configured source directories.
    const sources = project.sourceDirectories.filter(
        (directory) => directory !== project.generatedDirectory,
    );
    server.watcher.add([...sources, config]);
    server.watcher.on("all", (_event, file) => {
        if (file === config) {
            // Sources, suffix, and the generated directory may all have changed.
            server.restart().catch((error: unknown) => logger.error(String(error)));
            return;
        }
        if (file.endsWith(".svelte")) {
            // The preprocessor writes generated modules; only removals happen here.
            pruneComponent(project, file).catch((error: unknown) => logger.error(String(error)));
            return;
        }
        if (!/\.resi?$/.test(file)) return;
        if (!sources.some((directory) => file.startsWith(directory + sep))) return;
        clearTimeout(timer);
        timer = setTimeout(() => void rebuild(), 50);
    });
}

function report(logger: Logger, result: BuildResult): void {
    const output = formatBuildOutput(result.output);
    if (!result.ok) logger.error(`[svelte-rescript] ${output}`);
    else if (output) logger.info(`[svelte-rescript] ${output}`);
}
