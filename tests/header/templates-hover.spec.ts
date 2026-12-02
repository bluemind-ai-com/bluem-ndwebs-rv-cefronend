import { expect, test } from "@playwright/test";

const concepts = [
  ["ecommerce", "MORROW"], ["ai-platform", "ASTER"],
  ["photography", "JUNE ATLAS"], ["corporate", "MERIDIAN"],
  ["furniture", "FORM & FIELD"], ["real-estate", "HAVEN"],
  ["restaurant", "SERA"], ["online-store", "VERRA"],
] as const;

for (const width of [768, 1363]) {
  test(`all eight previews share hover behavior and still open: ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/templates");
    await expect(page.locator("[data-project-card]")).toHaveCount(8);
    const reject = page.getByRole("button", { name: "Reject all", exact: true });
    await expect(reject).toBeVisible();
    await reject.click();
    for (const [id, brand] of concepts) {
      const card = page.locator(`[data-project-card="${id}"]`);
      const preview = card.locator("[data-preview]");
      const toolbar = card.locator(':scope > div').first();
      const caption = card.locator(':scope > div').last();
      const cta = card.locator("[data-demo-cta]");
      await card.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await expect(card).toHaveCSS("opacity", "1");
      await expect(preview).toHaveCSS("filter", "none");
      await expect(toolbar).toHaveCSS("background-color", "rgb(255, 255, 255)");
      const captionText = await caption.innerText();
      await expect(preview).toHaveCSS("transition-duration", "0.16s, 0.16s");
      await preview.hover();
      await expect(preview).toHaveCSS("filter", "blur(2px)");
      await expect(preview).toHaveCSS("transform", "matrix(1.025, 0, 0, 1.025, 0, 0)");
      await expect(toolbar).toHaveCSS("background-color", "rgb(255, 255, 255)");
      for (const clear of [card, toolbar, caption, cta]) await expect(clear).toHaveCSS("filter", "none");
      for (const photo of await preview.locator("img").all()) await expect(photo).toHaveCSS("filter", "none");
      await expect(caption).toHaveText(captionText, { useInnerText: true });
      await expect(caption.locator("strong")).toHaveText(brand);
      await expect(cta).toHaveCSS("opacity", "1");
      if (width === 1363 && ["ecommerce", "ai-platform", "real-estate"].includes(id)) {
        await card.screenshot({ path: testInfo.outputPath(`${brand}-hover.png`) });
      }
      // Leaving before a transition ends must settle back without a stuck blur.
      await page.mouse.move(0, 0);
      await preview.hover();
      await page.mouse.move(0, 0);
      await expect(preview).toHaveCSS("filter", "none");
      await expect(preview).toHaveCSS("transform", "none");
      await expect(toolbar).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await preview.hover();
      const target = (await cta.boundingBox())!;
      await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(brand);
      await dialog.getByRole("button", { name: "Close preview", exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page).toHaveURL(/\/templates$/);
      await card.evaluate(el => (el as HTMLElement).blur());
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("mobile preview actions remain visible and keyboard focus keeps captions sharp", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${process.env.BASE_URL || "http://localhost:3198"}/templates`);
  for (const [id] of concepts) {
    const card = page.locator(`[data-project-card="${id}"]`);
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator("[data-demo-cta]")).toHaveCSS("opacity", "1");
    await card.focus();
    await expect(card.locator("[data-preview]")).toHaveCSS("filter", "blur(2px)");
    await expect(card.locator("[data-preview]")).toHaveCSS("transition-duration", "0s");
    await expect(card.locator(':scope > div').last()).toHaveCSS("filter", "none");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await context.close();
});
