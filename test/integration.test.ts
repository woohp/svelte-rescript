import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile, preprocess } from "svelte/compiler";
import { createServer, preview } from "vite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildProject } from "../src/build.js";
import { formatBuildOutput, pruneComponent, syncProject } from "../src/generated.js";
import { rescriptPreprocess } from "../src/index.js";
import { findProject } from "../src/project.js";
import { rescriptSvelteVite } from "../src/vite.js";

// One file, so builds of the shared fixture never run in parallel workers.
const repositoryRoot = process.cwd();
const fixtureRoot = join(repositoryRoot, "test", "fixtures", "app");
const generatedDirectory = join(fixtureRoot, ".svelte-rescript");
const filename = join(fixtureRoot, "src", "Component.svelte");

function run(source: string) {
    return preprocess(source, rescriptPreprocess(), { filename });
}

async function check() {
    const project = await findProject(fixtureRoot);
    await syncProject(project);
    const result = await buildProject(project);
    return {
        ok: result.ok,
        output: formatBuildOutput(result.output),
        colored: formatBuildOutput(result.output, true),
    };
}

describe("svelte-rescript in a namespaced project", { timeout: 30_000 }, () => {
    beforeAll(async () => {
        await mkdir(join(fixtureRoot, "node_modules"), { recursive: true });
        await symlink(
            repositoryRoot,
            join(fixtureRoot, "node_modules", "svelte-rescript"),
            "dir",
        ).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== "EEXIST") throw error;
        });
    });

    beforeEach(async () => {
        await rm(generatedDirectory, { recursive: true, force: true });
    });

    it("leaves other script languages unchanged", async () => {
        const source = "<script>let value = 1;</script><p>{value}</p>";
        expect((await run(source)).code).toBe(source);
    });

    it("compiles a runes component that Svelte accepts", async () => {
        const processed = await run(`<script lang="res">
type counter = {mutable value: int}
type props = {name: string}
let count = SvelteRunes.state({value: Utils.answer})
let double = SvelteRunes.derived(count.value * 2)
let props: props = SvelteRunes.props()
let increment = () => count.value = count.value + 1
</script>
<button onclick={increment}>{props.name}: {count.value}/{double}</button>`);

        expect(processed.code).not.toContain('lang="res"');
        expect(processed.code).toContain("$state");
        expect(processed.code).toContain("$props");
        expect(processed.code).toContain('"./Utils.res.js"');
        expect(processed.code).not.toContain("export {");
        expect(() => compile(processed.code, { filename, generate: "client" })).not.toThrow();
    });

    it("preserves only explicitly selected instance exports", async () => {
        const processed = await run(`<script lang="res">
// @svelte-export focus
let focus = () => ()
let hidden = 1
</script>`);

        expect(processed.code).toContain("export { focus };");
        expect(processed.code).not.toMatch(/export \{[^}]*hidden/);
        expect(() => compile(processed.code, { filename, generate: "client" })).not.toThrow();
    });

    it("preserves exports in module scripts", async () => {
        const processed = await run(`<script module lang="res">
let answer = 42
</script><p>module component</p>`);

        expect(processed.code).toContain("export {");
        expect(() => compile(processed.code, { filename, generate: "server" })).not.toThrow();
    });

    it("reports ReScript errors at the component location", async () => {
        const error = await run(`<h1>Before</h1>
<script lang="res">
let broken: int = "wrong"
</script>`).catch((error: unknown) => error);

        expect(error).toBeInstanceOf(Error);
        const message = (error as Error).message;
        expect(message).toContain(`${filename}:3:19-25`);
        expect(message).toContain('3 │ let broken: int = "wrong"');
        expect(message).not.toContain("\x1b");
    });

    it("rejects output ReScript kept after a dependency failed", async () => {
        const dependency = join(fixtureRoot, "src", "Dep.res");
        try {
            await writeFile(dependency, "let value = 1\n");
            await run('<script lang="res">\nlet doubled = Dep.value * 2\n</script>');

            await writeFile(dependency, "let value = missing\n");
            const error = await run(
                '<script lang="res">\nlet tripled = Dep.value * 3\n</script>',
            ).catch((error: unknown) => error);

            expect(error).toBeInstanceOf(Error);
            const message = (error as Error).message;
            expect(message).toContain(`could not compile the script in ${filename}`);
            expect(message).toContain(`${dependency}:1:13`);
        } finally {
            await rm(dependency, { force: true });
            await check();
        }
    });

    it("prunes generated modules for scripts a component no longer has", async () => {
        const component = join(fixtureRoot, "src", "Pruned.svelte");
        const modules = async () =>
            (await readdir(generatedDirectory)).filter((file) => file.endsWith(".res"));
        try {
            await writeFile(
                component,
                '<script module lang="res">let a = 1</script>\n<script lang="res">let b = 2</script>\n',
            );
            const project = await findProject(fixtureRoot);
            await syncProject(project);
            expect(await modules()).toHaveLength(2);

            await writeFile(component, '<script lang="res">let b = 2</script>\n');
            await pruneComponent(project, component);
            expect(await modules()).toEqual([
                expect.stringMatching(/^Svelte_Pruned_[0-9a-f]{8}\.res$/),
            ]);

            await rm(component);
            await pruneComponent(project, component);
            expect(await modules()).toEqual([]);
        } finally {
            await rm(component, { force: true });
        }
    });

    it("checks components against changed dependencies and prunes removed ones", async () => {
        const dependency = join(fixtureRoot, "src", "Dep.res");
        const component = join(fixtureRoot, "src", "Consumer.svelte");
        try {
            await writeFile(dependency, "let value = 1\n");
            await writeFile(
                component,
                '<script lang="res">\nlet doubled: int = Dep.value * 2\n</script>\n',
            );
            expect((await check()).ok).toBe(true);

            await writeFile(dependency, 'let value = "one"\n');
            const broken = await check();
            expect(broken.ok).toBe(false);
            expect(broken.output).toContain(`${component}:2:20-28`);
            expect(broken.output).not.toContain(generatedDirectory);
            expect(broken.output).not.toContain("\x1b");
            expect(broken.colored).toContain("\x1b[");
            expect(broken.colored).toContain(component);
            expect(broken.colored).not.toContain(generatedDirectory);

            await rm(component);
            await check();
            expect(await readdir(generatedDirectory)).toEqual([".gitignore"]);
        } finally {
            await rm(dependency, { force: true });
            await rm(component, { force: true });
            await check();
        }
    });

    it("starts the Vite dev server while ReScript has errors", async () => {
        const broken = join(fixtureRoot, "src", "Broken.res");
        await writeFile(broken, 'let value: int = "wrong"\n');
        try {
            const server = await createServer({
                root: fixtureRoot,
                configFile: false,
                logLevel: "silent",
                plugins: [rescriptSvelteVite()],
                server: { middlewareMode: true },
            });
            await server.close();
        } finally {
            await rm(broken, { force: true });
        }
    });

    it("does no ReScript work in vite preview", async () => {
        // Without a rescript.json, any project lookup would throw.
        const root = await mkdtemp(join(tmpdir(), "svelte-rescript-preview-"));
        try {
            const server = await preview({
                root,
                configFile: false,
                logLevel: "silent",
                plugins: [rescriptSvelteVite()],
                preview: { port: 0 },
            });
            await server.close();
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });
});
