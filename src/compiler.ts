import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { promisify } from "node:util";
import { expandComponentImports } from "./component-imports.js";
import type { ReScriptProject } from "./project.js";
import { findSvelteExports } from "./svelte-exports.js";
import { transformCompilerOutput } from "./transform-output.js";

const execFileAsync = promisify(execFile);

export interface CompileRequest {
    content: string;
    filename: string;
    moduleScript: boolean;
    project: ReScriptProject;
    cacheDir: string;
}

export async function createCacheDir(projectRoot: string): Promise<string> {
    const base = join(projectRoot, "node_modules", ".cache", "svelte-rescript");
    await mkdir(base, { recursive: true });
    return realpath(await mkdtemp(join(base, "process-")));
}

export async function compileScript(request: CompileRequest): Promise<string> {
    const hash = createHash("sha256")
        .update(request.filename)
        .update(request.moduleScript ? "module" : "instance")
        .update(request.content)
        .digest("hex")
        .slice(0, 16);
    const moduleName = `SvelteRes${hash}`;
    const sourceFile = join(request.cacheDir, `${moduleName}.res`);
    const outputFile = join(request.cacheDir, `${moduleName}.js`);
    await mkdir(request.cacheDir, { recursive: true });
    await writeFile(sourceFile, expandComponentImports(request.content), "utf8");

    const outputDirectory = relative(request.project.root, request.cacheDir) || ".";
    const args = [
        request.project.bscPath,
        ...request.project.compilerArgs,
        "-bs-package-name",
        request.project.name,
        "-bs-package-output",
        `esmodule:${outputDirectory}`,
    ];
    for (const includeDir of request.project.includeDirs) {
        args.push("-I", includeDir);
    }
    if (request.project.namespace) args.push("-bs-ns", request.project.namespace);
    args.push(sourceFile);

    await execFileAsync(process.execPath, args, {
        cwd: request.project.root,
        encoding: "utf8",
        env: { ...process.env, FORCE_COLOR: "0" },
        maxBuffer: 4 * 1024 * 1024,
    });

    return transformCompilerOutput(
        await readFile(outputFile, "utf8"),
        outputFile,
        request.filename,
        request.moduleScript,
        findSvelteExports(request.content),
    );
}
