import { describe, expect, it } from "vitest";
import { findEmbeddedScripts } from "../src/scripts.js";

describe("findEmbeddedScripts", () => {
    it("finds instance and module ReScript scripts with their positions", () => {
        const content = "let value = 1";
        const markup = [
            `<!-- <script lang="res">${content}</script> -->`,
            `<script module lang="res">${content}</script>`,
            `<script>let other = 2</script>`,
            `<script lang='rescript'>${content}</script>`,
        ].join("\n");

        expect(findEmbeddedScripts(markup)).toEqual([
            { content, moduleScript: true, position: { lineOffset: 1, columnOffset: 26 } },
            { content, moduleScript: false, position: { lineOffset: 3, columnOffset: 24 } },
        ]);
    });
});
