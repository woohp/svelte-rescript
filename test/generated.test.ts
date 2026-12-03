import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatBuildOutput, writeGeneratedModule } from "../src/generated.js";

describe("formatBuildOutput", () => {
    it("maps generated paths to component paths literally and strips colors", async () => {
        const root = await mkdtemp(join(tmpdir(), "svelte-rescript-generated-"));
        try {
            const project = {
                root,
                cli: "",
                sourceDirectories: [],
                generatedDirectory: join(root, ".svelte-rescript"),
                suffix: ".res.js",
            };
            const component = join(root, "Cost$&.svelte");
            const { source } = await writeGeneratedModule(project, component, {
                content: "let a = 1",
                moduleScript: false,
                position: { lineOffset: 0, columnOffset: 0 },
            });

            expect(formatBuildOutput(`\x1b[36m${source}\x1b[0m:1:5`)).toBe(`${component}:1:5`);
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });
});
