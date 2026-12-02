import { expect, test } from "@playwright/test";

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [390, 768, 1363]) {
    test(`Workflow small assistant link: ${locale} ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(locale => localStorage.setItem("bluemind-language", locale), locale);
      await page.goto("/how-we-work");
      const step = page.locator('[data-home-reveal-group="how-step-1"]');
      const link = step.locator('a[href="/ask-ai"]');
      const label = link.locator("span");
      const arrow = link.locator("svg");
      await link.scrollIntoViewIfNeeded();
      await expect(step).toHaveCSS("opacity", "1");
      await expect.poll(() => step.evaluate(el => el.getAnimations().length)).toBe(0);
      await page.mouse.move(0, 0);
      await expect(label).toHaveCSS("text-decoration-line", "none");
      await expect(link).toHaveCSS("font-size", "18px");
      await expect(link).toHaveCSS("min-height", "44px");
      const before = (await link.boundingBox())!;
      const arrowTransform = await arrow.evaluate(el => getComputedStyle(el).transform);
      const plain = async () => {
        await expect(link).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(link).toHaveCSS("border-top-width", "0px");
        await expect(link).toHaveCSS("box-shadow", "none");
        await expect(link).toHaveCSS("cursor", "pointer");
        await expect(arrow).toHaveCSS("transform", arrowTransform);
        await expect(arrow).toHaveAttribute("width", "18");
        await expect(step.locator("h2")).toHaveCSS("text-decoration-line", "none");
        const after = (await link.boundingBox())!;
        for (const key of ["width", "height", "x"] as const) expect(after[key]).toBeCloseTo(before[key], 1);
      };
      await plain();
      await link.hover();
      await expect(label).toHaveCSS("text-decoration-line", "underline");
      await expect(label).toHaveCSS("text-decoration-thickness", "1px");
      await plain();
      await page.mouse.move(0, 0);
      await expect(label).toHaveCSS("text-decoration-line", "none");
      await link.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(label).toHaveCSS("text-decoration-line", "underline");
      await expect(link).toHaveCSS("outline-style", "none");
      await plain();
      if (locale === "en" && width === 1363) await page.screenshot({ path: testInfo.outputPath("workflow-link-focused.png") });
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/ask-ai$/);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("textarea").first()).toBeVisible();
    });
  }
}
