import { spawn } from "node:child_process";
import type { ReScriptProject } from "./project.js";

export interface BuildResult {
    ok: boolean;
    /** Raw compiler output; see `formatBuildOutput`. */
    output: string;
}

interface BuildQueue {
    /** The latest scheduled build; the next one starts after it. */
    last: Promise<unknown>;
    /** A scheduled build that has not started yet, shared by everyone who asks for one. */
    next: Promise<BuildResult> | undefined;
}

/** Per project root, shared by the preprocessor, the Vite plugin, and the CLI. */
const queues = new Map<string, BuildQueue>();

/**
 * Runs `rescript build`, serialized per project. A request always gets a build that starts
 * after it was made; requests made before that build starts share it.
 */
export function buildProject(project: ReScriptProject): Promise<BuildResult> {
    const queue = queues.get(project.root) ?? { last: Promise.resolve(), next: undefined };
    queues.set(project.root, queue);
    if (queue.next) return queue.next;

    const build = queue.last
        .catch(() => undefined)
        .then(() => {
            queue.next = undefined;
            return runBuild(project);
        });
    queue.last = build;
    queue.next = build;
    return build;
}

function runBuild(project: ReScriptProject): Promise<BuildResult> {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [project.cli, "build"], {
            cwd: project.root,
            stdio: ["ignore", "pipe", "pipe"],
        });
        let output = "";
        child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
        child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
        child.once("error", reject);
        child.once("close", (code) => resolve({ ok: code === 0, output }));
    });
}
