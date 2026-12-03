import { describe, expect, it } from "vitest";
import { findSvelteExports } from "../src/svelte-exports.js";

describe("findSvelteExports", () => {
    it("reads and deduplicates export directives", () => {
        expect(
            findSvelteExports("// @svelte-export focus, reset\n// @svelte-export focus"),
        ).toEqual(["focus", "reset"]);
    });
});
