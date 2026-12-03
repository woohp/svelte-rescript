import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { PreprocessorGroup } from "svelte/compiler";
import { buildProject } from "./build.js";
import { formatBuildOutput, writeGeneratedModule } from "./generated.js";
import { findProject } from "./project.js";
import { contentPosition, isModuleScript, isReScript } from "./scripts.js";
import { findSvelteExports } from "./svelte-exports.js";
import { transformCompilerOutput } from "./transform-output.js";

/**
 * Compiles `<script lang="res">` blocks. Each script becomes a generated module in the
 * project's `.svelte-rescript` source directory and is compiled by `rescript build`.
 */
export function rescriptPreprocess(): PreprocessorGroup {
    return {
        name: "svelte-rescript",
        async script({ content, attributes, markup, filename }) {
            if (!isReScript(attributes)) return;
            if (!filename)
                throw new Error(
                    "svelte-rescript requires Svelte to provide the component filename.",
                );

            const project = await findProject(dirname(filename));
            const moduleScript = isModuleScript(attributes);
            const generated = await writeGeneratedModule(project, filename, {
                content,
                moduleScript,
                position: contentPosition(markup, content, moduleScript),
            });
            const build = await buildProject(project);
            if (!build.ok && build.output.includes(generated.source)) {
                throw new Error(formatBuildOutput(project, build.output));
            }

            const code = await readFile(generated.output, "utf8").catch(() => "");
            if (!code.includes(generated.marker)) {
                throw new Error(
                    `ReScript did not compile the script in ${filename}.\n${formatBuildOutput(project, build.output)}`,
                );
            }
            const { lang: _lang, ...outputAttributes } = attributes;
            return {
                code: transformCompilerOutput(
                    code,
                    generated.output,
                    filename,
                    moduleScript,
                    findSvelteExports(content),
                ),
                attributes: outputAttributes,
            };
        },
    };
}
