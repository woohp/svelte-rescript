import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { transformCompilerOutput } from "../src/transform-output.js";

describe("transformCompilerOutput", () => {
    it("removes instance exports", () => {
        expect(
            transformCompilerOutput(
                "let value = 1;\nexport { value };\n",
                "/tmp/cache/X.js",
                "/tmp/src/X.svelte",
                false,
            ),
        ).toBe("let value = 1;\n\n");
    });

    it("preserves module exports", () => {
        const code = "let value = 1;\nexport { value };\n";
        expect(transformCompilerOutput(code, "/tmp/cache/X.js", "/tmp/src/X.svelte", true)).toBe(
            code,
        );
    });

    it("rewrites compiler-generated imports but leaves raw imports alone", () => {
        const root = mkdtempSync(join(tmpdir(), "svelte-rescript-transform-"));
        const cache = join(root, "cache");
        const source = join(root, "src");
        mkdirSync(cache);
        mkdirSync(source);
        writeFileSync(join(source, "Utils.res.js"), "");
        const code =
            'import * as Utils from "../src/Utils.res.js";\nimport Child from "./Child.svelte";\n';
        expect(
            transformCompilerOutput(code, join(cache, "X.js"), join(source, "X.svelte"), false),
        ).toBe('import * as Utils from "./Utils.res.js";\nimport Child from "./Child.svelte";\n');
    });
});
