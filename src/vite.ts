import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";

export interface ReScriptSvelteViteOptions {
  /** Additional arguments passed to `rescript build` and `rescript watch`. */
  buildArgs?: string[];
  /** Hide ReScript compiler output. Defaults to false. */
  silent?: boolean;
}

/**
 * Configures Vite for embedded ReScript and owns the ReScript build/watch process.
 */
export function rescriptSvelteVite(options: ReScriptSvelteViteOptions = {}): Plugin {
  let child: ChildProcess | undefined;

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
      if (existsSync(join(config.root, ".bsb.lock"))) {
        log("An existing ReScript watcher is active; using it instead of starting another one.");
        return;
      }

      const cli = resolveReScriptCli(config.root);
      if (config.command === "build") {
        await runBuild(cli, config.root, options);
      } else {
        child = await runWatch(cli, config.root, options);
      }
    },
    configureServer(server) {
      server.httpServer?.once("close", stop);
    },
    closeBundle: stop,
  };

  function stop(): void {
    if (child && child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
    child = undefined;
  }
}

function resolveReScriptCli(root: string): string {
  const requireFromProject = createRequire(join(root, "package.json"));
  try {
    const packageJson = requireFromProject.resolve("rescript/package.json");
    return join(dirname(packageJson), "cli", "rescript.js");
  } catch {
    throw new Error(`Could not resolve "rescript" from ${root}. Install it in the Vite project.`);
  }
}

async function runBuild(
  cli: string,
  root: string,
  options: ReScriptSvelteViteOptions,
): Promise<void> {
  const process = launch(cli, ["build", ...(options.buildArgs ?? [])], root, options.silent);
  await new Promise<void>((resolve, reject) => {
    process.once("error", reject);
    process.once("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`ReScript build failed${signal ? ` with ${signal}` : ` with exit code ${code}`}.`));
    });
  });
}

async function runWatch(
  cli: string,
  root: string,
  options: ReScriptSvelteViteOptions,
): Promise<ChildProcess> {
  const process = launch(cli, ["watch", ...(options.buildArgs ?? [])], root, options.silent, true);
  await new Promise<void>((resolve, reject) => {
    let ready = false;
    const onData = (chunk: Buffer | string) => {
      if (!ready && chunk.toString().includes("Finished initial compilation")) {
        ready = true;
        resolve();
      }
    };
    process.stdout?.on("data", onData);
    process.stderr?.on("data", onData);
    process.once("error", reject);
    process.once("exit", (code, signal) => {
      if (!ready) reject(new Error(`ReScript watcher exited before its initial build completed (${signal ?? code}).`));
    });
  });
  return process;
}

function launch(
  cli: string,
  args: string[],
  root: string,
  silent = false,
  watch = false,
): ChildProcess {
  const child = spawn(globalThis.process.execPath, [cli, ...args], {
    cwd: root,
    env: { ...globalThis.process.env, FORCE_COLOR: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  if (!silent) {
    const output = (chunk: Buffer | string) => globalThis.process.stdout.write(`[svelte-rescript] ${chunk.toString()}`);
    child.stdout?.on("data", output);
    child.stderr?.on("data", output);
  }
  if (watch) child.unref();
  return child;
}

function log(message: string): void {
  console.log(`[svelte-rescript] ${message}`);
}
