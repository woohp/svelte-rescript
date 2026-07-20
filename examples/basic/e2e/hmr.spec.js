import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const exampleRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const probeFile = join(exampleRoot, "src", "HmrProbe.res");
const compilerLog = join(exampleRoot, "lib", "ocaml", ".compiler.log");

test("recovers HMR after a ReScript compiler error", async ({ page }) => {
  const original = await readFile(probeFile, "utf8");
  await page.goto("/");
  await expect(page.getByTestId("hmr-probe")).toHaveText("Watcher: ready");

  try {
    await writeFile(probeFile, "let message = () => missingValue\n");
    await expect.poll(async () => readFile(compilerLog, "utf8"), { timeout: 15_000 })
      .toContain("missingValue");

    await writeFile(probeFile, 'let message = () => "recovered"\n');
    await expect(page.getByTestId("hmr-probe")).toHaveText("Watcher: recovered", {
      timeout: 15_000,
    });
  } finally {
    await writeFile(probeFile, original);
  }

  await expect(page.getByTestId("hmr-probe")).toHaveText("Watcher: ready", {
    timeout: 15_000,
  });
});
