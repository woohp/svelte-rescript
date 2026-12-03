import { describe, expect, it } from "vitest";
import { findSvelteExports } from "../src/svelte-exports.js";
import { transformCompilerOutput } from "../src/transform-output.js";

describe("Svelte exports", () => {
    it("reads and deduplicates export directives", () => {
        expect(
            findSvelteExports("// @svelte-export focus, reset\n// @svelte-export focus"),
        ).toEqual(["focus", "reset"]);
    });

    it("preserves only selected compiler exports", () => {
        const code = "function focus() {}\nlet hidden = 1;\nexport { focus, hidden };\n";
        expect(transformCompilerOutput(code, "/tmp/X.js", "/tmp/X.svelte", false, ["focus"])).toBe(
            "function focus() {}\nlet hidden = 1;\n\n\nexport { focus };\n",
        );
    });

    it("rejects exports not emitted by ReScript", () => {
        const code = "let value = 1;\nexport { value };\n";
        expect(() =>
            transformCompilerOutput(code, "/tmp/X.js", "/tmp/X.svelte", false, ["missing"]),
        ).toThrow(/missing/);
    });
});
