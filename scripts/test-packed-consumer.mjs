import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const example = join(repositoryRoot, "examples", "basic");
const temporaryRoot = await mkdtemp(join(tmpdir(), "svelte-rescript-consumer-"));
const consumer = join(temporaryRoot, "consumer");

try {
    run("npm", ["pack", "--pack-destination", temporaryRoot], repositoryRoot);
    const tarball = (await readdir(temporaryRoot)).find((file) => file.endsWith(".tgz"));

    // The example app and its pinned versions, depending on the packed tarball instead of
    // the repository.
    const files = execFileSync("git", ["ls-files"], { cwd: example, encoding: "utf8" })
        .split("\n")
        .filter(Boolean);
    for (const file of files) await cp(join(example, file), join(consumer, file));
    const packageJson = JSON.parse(await readFile(join(example, "package.json"), "utf8"));
    delete packageJson.devDependencies["@playwright/test"];
    packageJson.devDependencies["svelte-rescript"] = pathToFileURL(
        join(temporaryRoot, tarball),
    ).href;
    await writeFile(join(consumer, "package.json"), JSON.stringify(packageJson, null, 4));

    run("npm", ["install", "--no-audit", "--no-fund"], consumer);
    run("npm", ["exec", "--no", "--", "svelte-rescript", "check"], consumer);
    run("npm", ["run", "build"], consumer);
    // A middleware-mode server must close without leaving the process alive.
    const closeServer = `import { createServer } from "vite";
const server = await createServer({ logLevel: "silent", server: { middlewareMode: true } });
await server.close();`;
    run(process.execPath, ["--input-type=module", "-e", closeServer], consumer, { timeout: 8_000 });
    console.log("Packed consumer check, build, and middleware cleanup passed.");
} finally {
    await rm(temporaryRoot, { recursive: true, force: true });
}

function run(command, args, cwd, options = {}) {
    execFileSync(command, args, { cwd, stdio: "inherit", ...options });
}
