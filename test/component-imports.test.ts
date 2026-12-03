import { describe, expect, it } from "vitest";
import { expandComponentImports } from "../src/component-imports.js";

describe("expandComponentImports", () => {
    it("expands a component directive without changing its line count", () => {
        const source =
            '// @svelte-component CounterButton from "./CounterButton.svelte"\nlet value = 1';
        const output = expandComponentImports(source);

        expect(output).toContain('import CounterButton from "./CounterButton.svelte";');
        expect(output.split("\n")).toHaveLength(source.split("\n").length);
    });

    it("rejects malformed directives", () => {
        expect(() =>
            expandComponentImports("// @svelte-component counterButton ./Button.svelte"),
        ).toThrow(/Expected/);
    });
});
