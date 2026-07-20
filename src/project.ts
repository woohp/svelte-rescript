import { access, readFile, realpath } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import JSON5 from "json5";

export interface ReScriptProject {
  root: string;
  name: string;
  bscPath: string;
  includeDirs: string[];
}

interface ReScriptConfig {
  name?: unknown;
  dependencies?: unknown;
  "bs-dependencies"?: unknown;
  "dev-dependencies"?: unknown;
  "bs-dev-dependencies"?: unknown;
}

export async function findProject(
  filename: string,
  configuredRoot?: string,
): Promise<ReScriptProject> {
  const root = configuredRoot
    ? await realpath(resolve(configuredRoot))
    : await findProjectRoot(dirname(resolve(filename)));
  const config = await readConfig(root);

  if (typeof config.name !== "string" || config.name.length === 0) {
    throw new Error(`ReScript config at ${join(root, "rescript.json")} needs a non-empty "name".`);
  }

  const requireFromProject = createRequire(join(root, "package.json"));
  let packageJson: string;
  try {
    packageJson = requireFromProject.resolve("rescript/package.json");
  } catch {
    throw new Error(`Could not resolve "rescript" from ${root}. Install it in the consuming project.`);
  }

  const includeDirs = [join(root, "lib", "ocaml")];
  const dependencies = dependencyNames(config);
  for (const dependency of dependencies) {
    const dependencyRoot = await resolvePackageRoot(requireFromProject, dependency);
    if (dependencyRoot) includeDirs.push(join(dependencyRoot, "lib", "ocaml"));
  }

  return {
    root,
    name: config.name,
    bscPath: join(dirname(packageJson), "cli", "bsc.js"),
    includeDirs,
  };
}

async function resolvePackageRoot(
  requireFromProject: NodeJS.Require,
  packageName: string,
): Promise<string | undefined> {
  const searchPaths = requireFromProject.resolve.paths(packageName) ?? [];
  for (const nodeModules of searchPaths) {
    const packageJson = join(nodeModules, packageName, "package.json");
    try {
      return dirname(await realpath(packageJson));
    } catch {
      // Continue through Node's package search paths.
    }
  }
  return undefined;
}

async function findProjectRoot(start: string): Promise<string> {
  let directory = await realpath(start);
  while (true) {
    try {
      await access(join(directory, "rescript.json"));
      return directory;
    } catch {
      const parent = dirname(directory);
      if (parent === directory) break;
      directory = parent;
    }
  }
  throw new Error(`No rescript.json found from ${start}.`);
}

async function readConfig(root: string): Promise<ReScriptConfig> {
  const path = join(root, "rescript.json");
  try {
    return JSON5.parse<ReScriptConfig>(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`Could not parse ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function dependencyNames(config: ReScriptConfig): string[] {
  const values = [
    config.dependencies,
    config["bs-dependencies"],
    config["dev-dependencies"],
    config["bs-dev-dependencies"],
  ];
  return [...new Set(values.flatMap((value) => Array.isArray(value) ? value.filter(isString) : []))];
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}
