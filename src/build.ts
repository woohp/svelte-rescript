import { spawn } from "node:child_process";
import type { ReScriptProject } from "./project.js";

export interface BuildResult {
    ok: boolean;
    /** Raw compiler output; see `formatBuildOutput`. */
    output: string;
}

interface BuildQueue {
    running?: Promise<BuildResult> | undefined;
    queued?: Promise<BuildResult> | undefined;
}

/** Per project root, shared by the preprocessor and the Vite plugin. */
const queues = new Map<string, BuildQueue>();

/**
 * Runs `rescript build`, serialized per project. A request always gets a build that starts
 * after it was made; requests made during a build share the next one.
 */
export function buildProject(project: ReScriptProject): Promise<BuildResult> {
    let queue = queues.get(project.root);
    if (!queue) queues.set(project.root, (queue = {}));
    if (queue.queued) return queue.queued;
    if (!queue.running) return start(queue, project);

    const next = queue.running
        .catch(() => undefined)
        .then(() => {
            queue.queued = undefined;
            return start(queue, project);
        });
    return (queue.queued = next);
}

function start(queue: BuildQueue, project: ReScriptProject): Promise<BuildResult> {
    const build = runBuild(project).finally(() => {
        if (queue.running === build) queue.running = undefined;
    });
    return (queue.running = build);
}

function runBuild(project: ReScriptProject): Promise<BuildResult> {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [project.cli, "build"], {
            cwd: project.root,
            env: { ...process.env, FORCE_COLOR: "0" },
            stdio: ["ignore", "pipe", "pipe"],
        });
        let output = "";
        child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
        child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
        child.once("error", reject);
        child.once("close", (code) => resolve({ ok: code === 0, output }));
    });
}
