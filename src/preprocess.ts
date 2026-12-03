import { createHash } from "node:crypto";
import type { PreprocessorGroup } from "svelte/compiler";
import { compileScript, createCacheDir } from "./compiler.js";
import { contentPosition, rewriteDiagnostic } from "./diagnostics.js";
import { findProject, type ReScriptProject } from "./project.js";

export interface ReScriptPreprocessOptions {
    /** Override automatic rescript.json discovery. */
    projectRoot?: string;
    /** Also process lang="rescript". Defaults to true. */
    longLanguageName?: boolean;
}

export function rescriptPreprocess(options: ReScriptPreprocessOptions = {}): PreprocessorGroup {
    const projects = new Map<string, Promise<ReScriptProject>>();
    const cacheDirectories = new Map<string, Promise<string>>();
    const compilations = new Map<string, Promise<string>>();

    return {
        name: "svelte-rescript",
        async script({ content, attributes, markup, filename }) {
            const language = attributes.lang;
            if (
                language !== "res" &&
                !(options.longLanguageName !== false && language === "rescript")
            )
                return;
            if (!filename)
                throw new Error(
                    "svelte-rescript requires Svelte to provide the component filename.",
                );

            const project = await getProject(filename);
            const cacheDir = await getCacheDirectory(project.root);
            const moduleScript = attributes.module === true || attributes.context === "module";
            const key = createHash("sha256")
                .update(filename)
                .update(moduleScript ? "module" : "instance")
                .update(content)
                .digest("hex");
            let compilation = compilations.get(key);
            if (!compilation) {
                compilation = compileScript({ content, filename, moduleScript, project, cacheDir });
                compilations.set(key, compilation);
            }

            try {
                const code = await compilation;
                const { lang: _lang, ...outputAttributes } = attributes;
                return { code, attributes: outputAttributes };
            } catch (error) {
                compilations.delete(key);
                throw new Error(
                    rewriteDiagnostic(
                        compilerMessage(error),
                        cacheDir,
                        filename,
                        contentPosition(markup, content, moduleScript),
                    ),
                    { cause: error },
                );
            }
        },
    };

    function getProject(filename: string): Promise<ReScriptProject> {
        const key = options.projectRoot ?? filename;
        let project = projects.get(key);
        if (!project) {
            project = findProject(filename, options.projectRoot);
            projects.set(key, project);
        }
        return project;
    }

    function getCacheDirectory(projectRoot: string): Promise<string> {
        let cacheDirectory = cacheDirectories.get(projectRoot);
        if (!cacheDirectory) {
            cacheDirectory = createCacheDir(projectRoot);
            cacheDirectories.set(projectRoot, cacheDirectory);
        }
        return cacheDirectory;
    }
}

function compilerMessage(error: unknown): string {
    if (typeof error === "object" && error !== null) {
        const stderr = "stderr" in error ? error.stderr : undefined;
        if (typeof stderr === "string" && stderr.trim()) return stderr.trim();
    }
    return error instanceof Error ? error.message : String(error);
}
