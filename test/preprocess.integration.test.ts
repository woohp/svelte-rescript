import { join } from "node:path";
import { compile, preprocess } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { rescriptPreprocess } from "../src/index.js";

const projectRoot = process.cwd();
const filename = join(projectRoot, "test", "fixtures", "Counter.svelte");

describe("rescriptPreprocess", () => {
    it("leaves other script languages unchanged", async () => {
        const source = "<script>let value = 1;</script><p>{value}</p>";
        const result = await preprocess(source, rescriptPreprocess({ projectRoot }), { filename });
        expect(result.code).toBe(source);
    });

    it("compiles a runes component that Svelte accepts", async () => {
        const source = `<script lang="res">
type counter = {mutable value: int}
type props = {name: string}
let count = SvelteRunes.state({value: 0})
let double = SvelteRunes.derived(count.value * 2)
let props: props = SvelteRunes.props()
let increment = () => count.value = count.value + 1
</script>
<button onclick={increment}>{props.name}: {count.value}/{double}</button>`;
        const processed = await preprocess(source, rescriptPreprocess({ projectRoot }), {
            filename,
        });

        expect(processed.code).not.toContain('lang="res"');
        expect(processed.code).toContain("$state");
        expect(processed.code).toContain("$props");
        expect(processed.code).not.toContain("export {");
        expect(() => compile(processed.code, { filename, generate: "client" })).not.toThrow();
    });

    it("preserves only explicitly selected instance exports", async () => {
        const source = `<script lang="res">
// @svelte-export focus
let focus = () => ()
let hidden = 1
</script>`;
        const processed = await preprocess(source, rescriptPreprocess({ projectRoot }), {
            filename,
        });

        expect(processed.code).toContain("export { focus };");
        expect(processed.code).not.toMatch(/export \{[^}]*hidden/);
        expect(() => compile(processed.code, { filename, generate: "client" })).not.toThrow();
    });

    it("preserves exports in module scripts", async () => {
        const source = `<script module lang="res">
let answer = 42
</script><p>module component</p>`;
        const processed = await preprocess(source, rescriptPreprocess({ projectRoot }), {
            filename,
        });

        expect(processed.code).toContain("export {");
        expect(() => compile(processed.code, { filename, generate: "server" })).not.toThrow();
    });

    it("reports ReScript errors against the Svelte component", async () => {
        const source = `<h1>Before</h1>
<script lang="res">
let broken: int = "wrong"
</script>`;

        await expect(
            preprocess(source, rescriptPreprocess({ projectRoot }), { filename }),
        ).rejects.toThrow(/Counter\.svelte:3:/);
    });
});
