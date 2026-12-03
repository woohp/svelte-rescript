import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { compile, preprocess } from "svelte/compiler";
import { rescriptPreprocess } from "../src/index.js";
import { findProject, splitArguments } from "../src/project.js";

const repositoryRoot = process.cwd();
const fixtureRoot = join(repositoryRoot, "test", "fixtures", "namespaced");
const filename = join(fixtureRoot, "Component.svelte");

describe("ReScript project configuration", () => {
    beforeAll(() => {
        execFileSync(
            process.execPath,
            [join(repositoryRoot, "node_modules", "rescript", "cli", "rescript.js"), "build"],
            { cwd: fixtureRoot, stdio: "pipe" },
        );
    });

    it("splits quoted compiler arguments without invoking a shell", () => {
        expect(splitArguments('-open Belt -ppx "./tools/my ppx"')).toEqual([
            "-open",
            "Belt",
            "-ppx",
            "./tools/my ppx",
        ]);
    });

    it("loads compiler flags and the generated namespace map", async () => {
        const project = await findProject(filename);
        expect(project.compilerArgs).toEqual(["-open", "Belt"]);
        expect(project.namespace).toBe("NamespacedFixture");
    });

    it("compiles an embedded script against a namespaced project module", async () => {
        const source = '<script lang="res">let value = Utils.answer</script><p>{value}</p>';
        const processed = await preprocess(source, rescriptPreprocess(), { filename });

        expect(processed.code).toContain("Utils.res.js");
        expect(() => compile(processed.code, { filename, generate: "client" })).not.toThrow();
    });
});
