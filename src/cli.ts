#!/usr/bin/env node
import { buildProject } from "./build.js";
import { formatBuildOutput, syncProject } from "./generated.js";
import { findProject } from "./project.js";

const usage = `Usage: svelte-rescript check

Writes every <script lang="res"> in the project to .svelte-rescript/, runs \`rescript build\`,
and reports errors at their .svelte locations. Exits non-zero on errors.`;

const [command, ...rest] = process.argv.slice(2);
if (command !== "check" || rest.length > 0) {
    console.error(usage);
    process.exit(2);
}

try {
    const project = await findProject(process.cwd());
    await syncProject(project);
    const result = await buildProject(project);
    const stream = result.ok ? process.stdout : process.stderr;
    // Colors for people at a terminal; plain text for pipes, CI logs, and agents.
    const color = stream.isTTY && !process.env.NO_COLOR;
    stream.write(`${formatBuildOutput(project, result.output, color)}\n`);
    process.exitCode = result.ok ? 0 : 1;
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
