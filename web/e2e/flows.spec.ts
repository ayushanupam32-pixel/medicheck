// The other two ways in: typing a brand name, and finding the nearest Kendra by PIN code.
// Each step is also checked for accessibility, since these screens appear only after input.

import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { checkRow, expectAccessible, openPage } from "./helpers";

test("typed search: Telma 40 -> pick the pack -> Jan Aushadhi generic with savings", async ({
  page,
}) => {
  await openPage(page, "/en/search");
  await page.getByLabel("Medicine name on your strip").fill("Telma 40");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("Which one is yours?")).toBeVisible();
  await expectAccessible(page);

  await page
    .getByRole("button", { name: /Telma 40 Tablet/ })
    .first()
    .click();
  await expect(page.getByText("Telmisartan Tablets IP 40mg")).toBeVisible();
  await expect(page.getByText(/Save ₹[\d.]+ on a pack like yours/)).toBeVisible();
  await expectAccessible(page);
});

test("nearest Kendra by PIN code: 3 Kendras with distances", async ({ page }) => {
  await openPage(page, "/en/kendras");
  await page.getByLabel("Enter your PIN code").fill("110001");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await expect(page.getByText(/km away/)).toHaveCount(3);
  await expect(page.getByText("Using the approximate centre of your PIN code area.")).toBeVisible();
  await expectAccessible(page);
});

test("typed search runs all five checks: a batch from a real CDSCO alert gives a red alert", async ({
  page,
}) => {
  await openPage(page, "/en/search");
  await page.getByLabel("Medicine name on your strip").fill("Taxim-O 200");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByRole("button", { name: /Taxim-O 200 Tablet/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Checks for this strip" })).toBeVisible();
  for (const row of ["Cheaper generic", "Batch safety", "Fair price", "Banned combination"]) {
    await expect(checkRow(page, row)).toBeVisible();
  }
  await expect(checkRow(page, "Nearest Jan Aushadhi Kendra")).toBeVisible();
  // No batch typed yet: the check says so instead of calling the batch safe.
  await expect(checkRow(page, "Batch safety")).toContainText("Couldn't check");
  await expect(page.getByRole("heading", { name: "Some checks not completed" })).toBeVisible();

  await page.getByLabel("Batch number").fill("25460922");
  await page.getByLabel("MRP (₹)", { exact: true }).fill("119.31");
  await page.getByLabel("How many in the strip", { exact: true }).fill("10");
  await page.getByLabel("Manufactured (MM/YYYY)").fill("05/2025");
  await expect(page.getByRole("heading", { name: "Government alert" })).toBeVisible();
  await expect(checkRow(page, "Batch safety")).toContainText("Alert");
  await expect(checkRow(page, "Batch safety")).toContainText("25460922");
  await expect(checkRow(page, "Fair price")).toContainText("above the government ceiling");
  await expectAccessible(page);
});

test("home page search: typing a name goes straight to the matches", async ({ page }) => {
  await openPage(page, "/en");
  await page.getByLabel("Or type a name, e.g. Telma 40").fill("Telma 40");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/search\?q=Telma/);
  await expect(page.getByRole("heading", { name: "Which one is yours?" })).toBeVisible();
});

test("scan photos: a photo can be replaced, and the front alone is enough to read", async ({
  page,
}) => {
  const strip = resolve(__dirname, "..", "..", "demo", "1-everyday", "01-telmikind-40");
  const gallery = page.locator('input[type="file"]:not([capture])');
  await openPage(page, "/en/scan");
  const read = page.getByRole("button", { name: "Read my strip" });
  await expect(read).toBeDisabled();
  await gallery.setInputFiles(resolve(strip, "back.jpg"));
  await expect(page.getByRole("heading", { name: "Step 2 of 3" })).toBeFocused();
  // Back to the first photo, to take it again.
  await page.getByRole("button", { name: "Front" }).click();
  await expect(page.getByRole("button", { name: "Retake" })).toBeVisible();
  await gallery.setInputFiles(resolve(strip, "front.jpg"));
  await expect(page.getByRole("heading", { name: "Step 2 of 3" })).toBeFocused();
  await expectAccessible(page);
  await read.click();
  await expect(page.getByLabel("Medicine name")).toHaveValue("TELMIKIND 40");
  // No back photo: nothing is made up for the batch.
  await expect(page.getByLabel("Batch number")).toHaveValue("");
  await page.getByRole("button", { name: "Check my medicine" }).click();
  // A check that could not run keeps the verdict from being "No alerts found".
  await expect(page.getByRole("heading", { name: "Some checks not completed" })).toBeVisible();
  // "Fix the strip details" opens the form again, above the result.
  await page.getByRole("button", { name: "Fix the strip details" }).click();
  await page.getByLabel("Batch number").fill("DM2506");
  await expect(checkRow(page, "Batch safety")).toContainText("Nothing found");
});
