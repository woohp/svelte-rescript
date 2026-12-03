import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const temporaryRoot = await mkdtemp(join(tmpdir(), "svelte-rescript-consumer-"));
const packageDirectory = join(temporaryRoot, "package");
const consumerDirectory = join(temporaryRoot, "consumer");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

try {
    await mkdir(packageDirectory);
    await mkdir(join(consumerDirectory, "src"), { recursive: true });
    run(npm, ["pack", "--pack-destination", packageDirectory], repositoryRoot);
    const tarballName = (await readdir(packageDirectory)).find((file) => file.endsWith(".tgz"));
    if (!tarballName) throw new Error("npm pack did not produce a tarball.");
    const tarball = join(packageDirectory, tarballName);

    await writeFile(
        join(consumerDirectory, "package.json"),
        JSON.stringify(
            {
                name: "svelte-rescript-packed-consumer",
                private: true,
                type: "module",
                scripts: { build: "vite build" },
                dependencies: {
                    "svelte-rescript": pathToFileURL(tarball).href,
                    svelte: "5.56.7",
                },
                devDependencies: {
                    "@sveltejs/vite-plugin-svelte": "7.2.0",
                    rescript: "12.3.0",
                    vite: "8.1.5",
                },
            },
            null,
            2,
        ),
    );

    await writeFile(
        join(consumerDirectory, "rescript.json"),
        JSON.stringify(
            {
                name: "svelte-rescript-packed-consumer",
                sources: ["src", ".svelte-rescript"],
                dependencies: ["svelte-rescript"],
                "package-specs": { module: "esmodule", "in-source": true },
                suffix: ".res.js",
            },
            null,
            2,
        ),
    );

    await writeFile(
        join(consumerDirectory, "svelte.config.js"),
        `
import { rescriptPreprocess } from "svelte-rescript";
export default { preprocess: [rescriptPreprocess()] };
`,
    );
    await writeFile(
        join(consumerDirectory, "vite.config.js"),
        `
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { rescriptSvelteVite } from "svelte-rescript/vite";
import { defineConfig } from "vite";
export default defineConfig({ plugins: [rescriptSvelteVite({ silent: true }), svelte()] });
`,
    );
    await writeFile(
        join(consumerDirectory, "index.html"),
        '<div id="app"></div><script type="module" src="/src/main.js"></script>',
    );
    await writeFile(
        join(consumerDirectory, "src", "main.js"),
        `
import { mount } from "svelte";
import App from "./App.svelte";
mount(App, { target: document.getElementById("app") });
`,
    );
    await writeFile(
        join(consumerDirectory, "src", "Child.svelte"),
        "<script>let { count } = $props();</script><p>{count}</p>",
    );
    await writeFile(
        join(consumerDirectory, "src", "App.svelte"),
        `<script lang="res">
// @svelte-component Child from "./Child.svelte"
let count = SvelteRunes.state(ref(1))
</script>
<Child count={count.contents} />
`,
    );
    await writeFile(
        join(consumerDirectory, "verify-server-cleanup.mjs"),
        `
import { createServer } from "vite";

const server = await createServer({ logLevel: "silent", server: { middlewareMode: true } });
await server.close();
console.log("Middleware server cleanup passed.");
`,
    );

    run(npm, ["install", "--no-audit", "--no-fund"], consumerDirectory);
    run(npm, ["exec", "--no", "--", "svelte-rescript", "check"], consumerDirectory);
    run(npm, ["run", "build"], consumerDirectory);
    run(process.execPath, ["verify-server-cleanup.mjs"], consumerDirectory, { timeout: 8_000 });
    console.log("Packed consumer check, build, and middleware cleanup passed.");
} finally {
    await rm(temporaryRoot, { recursive: true, force: true });
}

function run(command, args, cwd, options = {}) {
    execFileSync(command, args, { cwd, stdio: "inherit", ...options });
}
