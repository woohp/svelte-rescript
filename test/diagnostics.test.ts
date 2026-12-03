import { describe, expect, it } from "vitest";
import { contentPosition, rewriteDiagnostic } from "../src/diagnostics.js";

describe("diagnostic mapping", () => {
    it("selects the matching instance or module script", () => {
        const content = "let broken = value";
        const markup = `<script module>${content}</script>\n<div />\n<script lang="res">${content}</script>`;

        expect(contentPosition(markup, content, false)).toEqual({
            lineOffset: 2,
            columnOffset: 19,
        });
        expect(contentPosition(markup, content, true)).toEqual({ lineOffset: 0, columnOffset: 15 });
    });

    it("maps first-line columns and later script lines", () => {
        const cache = "/project/node_modules/.cache/svelte-rescript/process-1";
        const message = `${cache}/SvelteResabcd.res:1:5-9\n${cache}/SvelteResabcd.res:2:3-7`;
        expect(
            rewriteDiagnostic(message, cache, "/project/Component.svelte", {
                lineOffset: 4,
                columnOffset: 19,
            }),
        ).toBe("/project/Component.svelte:5:24-28\n/project/Component.svelte:6:3-7");
    });
});
