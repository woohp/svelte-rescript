import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { transformCompilerOutput } from "../src/transform-output.js";

describe("transformCompilerOutput", () => {
    it("rewrites compiler-generated imports but leaves raw imports alone", () => {
        const root = mkdtempSync(join(tmpdir(), "svelte-rescript-transform-"));
        try {
            const generated = join(root, "generated");
            const source = join(root, "src");
            mkdirSync(generated);
            mkdirSync(source);
            writeFileSync(join(source, "Utils.res.js"), "");
            const code =
                'import * as Utils from "../src/Utils.res.js";\nimport Child from "./Child.svelte";\n';
            expect(
                transformCompilerOutput(
                    code,
                    join(generated, "X.js"),
                    join(source, "X.svelte"),
                    false,
                ),
            ).toBe(
                'import * as Utils from "./Utils.res.js";\nimport Child from "./Child.svelte";\n',
            );
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });

    it("rejects selected exports that ReScript did not emit", () => {
        const code = "let value = 1;\nexport { value };\n";
        expect(() =>
            transformCompilerOutput(code, "/tmp/X.js", "/tmp/X.svelte", false, ["missing"]),
        ).toThrow(/missing/);
    });
});
