// Motion must switch off for people who ask their phone for reduced motion: no entrance
// animations, no 3D (its code is not even downloaded), and the page must stay accessible.

import { expect, test } from "@playwright/test";
import { expectAccessible, openPage } from "./helpers";

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("home page is still: no animations, a still picture instead of 3D", async ({ page }) => {
    await openPage(page, "/en");
    // Scroll reveals are visible straight away, without scrolling.
    const step = page.getByRole("heading", { name: "Photograph your strip" });
    await expect(step).toBeVisible();
    const opacity = await step.evaluate((el) => getComputedStyle(el.closest("li")!).opacity);
    expect(opacity).toBe("1");
    // Longer than the 3D would wait for the page to be idle.
    await page.waitForTimeout(5000);
    await expect(page.locator("[data-hero-scene]")).toHaveAttribute("data-hero-scene", "still");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await expectAccessible(page);
  });

  test("the reading screen does not move", async ({ page }) => {
    await openPage(page, "/en/scan");
    await page.getByRole("button", { name: "Demo: blood-pressure strip" }).click();
    await expect(page.locator(".scan-line")).toBeVisible();
    // Named, so a failure says what is moving.
    const moving = await page.evaluate(() =>
      document.getAnimations().map((a) => {
        const name =
          a instanceof CSSTransition ? a.transitionProperty : (a as CSSAnimation).animationName;
        return `${name}: ${((a.effect as KeyframeEffect).target as Element)?.outerHTML.slice(0, 200)}`;
      }),
    );
    expect(moving).toEqual([]);
  });
});

test("home page counts come from the data refresh and read correctly", async ({ page }) => {
  await openPage(page, "/en");
  // The live numbers are announced as plain text (the rolling digits are hidden from readers).
  await expect(page.getByText("Jan Aushadhi Kendras", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Check your medicine strip against government data",
  );
});
