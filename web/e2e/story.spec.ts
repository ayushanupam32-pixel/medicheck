// The story page in its two forms: the cinematic one (a wide screen where motion is welcome) and
// the still one (phones, reduced motion, no JavaScript), where all the text simply follows.

import { expect, test, type Page } from "@playwright/test";
import { expectAccessible } from "./helpers";

const scene = (page: Page, i: number) => page.locator(`[data-scene="${i}"]`);

/** Scroll to a part of the hero: 0 is its top, 1 its end. */
const heroTo = (page: Page, p: number) =>
  page.evaluate((p) => {
    const hero = document.querySelector<HTMLElement>(".story-hero")!;
    const stage = document.querySelector<HTMLElement>(".story-stage")!;
    scrollTo({ top: p * (hero.offsetHeight - stage.offsetHeight), behavior: "instant" });
  }, p);

test.describe("wide screen", () => {
  test.use({ viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false });

  for (const locale of ["en", "hi", "ta"]) {
    test(`/${locale}/story shows one scene at a time, each inside the screen`, async ({ page }) => {
      await page.goto(`/${locale}/story`);
      await expect(page.locator(".story-hero")).not.toHaveAttribute("data-still");
      for (let i = 0; i < 5; i++) {
        await heroTo(page, i === 0 ? 0 : i === 4 ? 1 : (i + 0.5) / 5);
        await expect(scene(page, i)).toHaveAttribute("data-on", "");
        await expect(page.locator("[data-scene][data-on]")).toHaveCount(1);
        const inside = await scene(page, i).evaluate((s) => {
          const stage = s.parentElement!.getBoundingClientRect();
          return [...s.children].every((c) => {
            const r = c.getBoundingClientRect();
            return r.top >= stage.top && r.bottom <= stage.bottom;
          });
        });
        expect(inside, `scene ${i} fits`).toBe(true);
      }
      await expect(scene(page, 4).getByRole("link")).toHaveAttribute("href", `/${locale}/scan`);
    });
  }

  test("large text that no longer fits falls back to the still version", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 570 });
    await page.goto("/ta/story");
    await page.evaluate(() => (document.documentElement.dataset.text = "large"));
    await expect(page.locator(".story-hero")).toHaveAttribute("data-still", "");
    await expect(scene(page, 2)).toHaveCSS("opacity", "1");
  });
});

test.describe("reduced motion on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false });
  test("is still, complete and accessible", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en/story");
    await expect(page.locator(".story-stage")).toHaveCSS("position", "relative");
    for (let i = 0; i < 5; i++) await expect(scene(page, i)).toHaveCSS("opacity", "1");
    await expectAccessible(page);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("all text is there", async ({ page }) => {
    await page.goto("/en/story");
    for (let i = 0; i < 5; i++) await expect(scene(page, i)).toHaveCSS("opacity", "1");
    await expect(page.locator("#story-close .w").first()).toHaveCSS("opacity", "1");
  });
});

test("the live demo reads the strip, sends nothing, and works offline", async ({
  page,
  context,
}) => {
  const sent: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && sent.push(`${r.method()} ${r.url()}`));
  await page.goto("/en/story");
  await page.getByRole("button", { name: "Read the demo strip" }).click();
  await expect(page.locator(".trust-live")).toContainText("DM2506");
  await expectAccessible(page);

  await context.setOffline(true);
  await page.getByRole("button", { name: "Read it again" }).click();
  await expect(page.locator(".trust-live")).toContainText("You are offline");
  await expect(page.locator(".trust-live")).toContainText("DM2506");
  expect(sent).toEqual([]);
});
