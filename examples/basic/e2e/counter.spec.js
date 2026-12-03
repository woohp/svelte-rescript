import { expect, test } from "@playwright/test";

test("renders and updates the ReScript counter without runtime errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Svelte + ReScript" })).toBeVisible();
    await expect(page.getByText("0 clicks")).toBeVisible();
    await expect(page.getByText("Derived value: 0")).toBeVisible();

    await page.getByRole("button", { name: "Increment: 0" }).click();
    await expect(page.getByText("1 click")).toBeVisible();
    await expect(page.getByText("Derived value: 2")).toBeVisible();

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("0 clicks")).toBeVisible();
    expect(errors).toEqual([]);
});
