import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const exampleRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const probeFile = join(exampleRoot, "src", "HmrProbe.res");

test("recovers HMR after a ReScript compiler error", async ({ page }) => {
    const original = await readFile(probeFile, "utf8");
    await page.goto("/");
    await expect(page.getByTestId("hmr-probe")).toHaveText("Watcher: ready");

    try {
        await writeFile(probeFile, "let message = () => missingValue\n");
        await expect(page.locator("vite-error-overlay")).toBeAttached({ timeout: 15_000 });
        // ReScript keeps the last valid JS output while the compiler error is displayed.
        await expect(page.getByTestId("hmr-probe")).toHaveText("Watcher: ready");

        await writeFile(probeFile, 'let message = () => "recovered"\n');
        await expect(page.getByTestId("hmr-probe")).toHaveText("Watcher: recovered", {
            timeout: 15_000,
        });
        await expect(page.locator("vite-error-overlay")).not.toBeAttached();
    } finally {
        await writeFile(probeFile, original);
    }

    await expect(page.getByTestId("hmr-probe")).toHaveText("Watcher: ready", {
        timeout: 15_000,
    });
});
