import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
  });
});

for (const width of [307, 375, 390, 430, 768, 1440, 1920]) {
  test(`vertical menu slide and reversal at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/");
    const header = page.locator("header[data-scrolled]");
    await expect(header.locator('[data-home-entry="header"]')).toHaveCSS("transform", "none");
    const button = header.locator('[aria-controls="header-navigation"]');
    const panel = page.locator("#header-navigation");
    const surface = panel.locator('[class*="dropdownViewport"]');
    const clip = panel.locator('[class*="dropdownClip"]');
    const headerBox = await header.boundingBox();
    const translation = () => surface.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42);
    const closedY = await translation();
    expect(closedY).toBeLessThan(-100);
    await expect(surface).toHaveCSS("transition-property", "transform");
    await expect(surface).toHaveCSS("transition-duration", "0.25s");
    await expect(surface).toHaveCSS("transition-timing-function", "ease-out");
    await expect(clip).toHaveCSS("overflow", "hidden");

    await button.hover();
    await expect(panel).toHaveAttribute("data-open", "true");
    await expect.poll(translation).toBe(0);
    await expect(panel).toHaveCSS("opacity", "1");
    const buttonBox = (await button.boundingBox())!;
    const panelBox = (await panel.boundingBox())!;
    const surfaceBox = (await surface.boundingBox())!;
    await page.mouse.move(buttonBox.x + buttonBox.width / 2, panelBox.y + 16, { steps: 15 });
    await page.waitForTimeout(100);
    await page.mouse.move(surfaceBox.x + surfaceBox.width - 8, panelBox.y + 16, { steps: 15 });
    await page.waitForTimeout(100);
    await expect(panel).toHaveAttribute("data-open", "true");
    await surface.getByRole("link", { name: "Services", exact: true }).hover();
    await expect(panel).toHaveAttribute("data-open", "true");
    await page.screenshot({ path: testInfo.outputPath(`menu-open-${width}.png`) });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await button.hover();
      await expect.poll(translation).toBe(0);
      // Observe the actual reentry commit without delaying it with assertions.
      const observation = await panel.evaluateHandle(nav => {
        const surface = nav.querySelector<HTMLElement>('[class*="dropdownViewport"]')!;
        const samples: Array<{ open: string | null; y: number; present: string | null; opacity: string }> = [];
        const observer = new MutationObserver(() => samples.push({
          open: nav.getAttribute("data-open"),
          y: new DOMMatrixReadOnly(getComputedStyle(surface).transform).m42,
          present: nav.getAttribute("data-present"),
          opacity: getComputedStyle(nav).opacity,
        }));
        observer.observe(nav, { attributes: true, attributeFilter: ["data-open"] });
        return { samples, observer };
      });
      await page.mouse.move(width - 1, 850);
      await page.waitForFunction(() => {
        const nav = document.querySelector('#header-navigation')!;
        const surface = nav.querySelector('[class*="dropdownViewport"]')!;
        return nav.getAttribute("data-open") === "false"
          && new DOMMatrixReadOnly(getComputedStyle(surface).transform).m42 < -5;
      });
      await page.mouse.move(buttonBox.x + buttonBox.width / 2,
        attempt === 1 ? panelBox.y + 4 : buttonBox.y + buttonBox.height / 2);
      await expect(panel).toHaveAttribute("data-open", "true");
      const samples = await observation.evaluate(({ samples, observer }) => { observer.disconnect(); return samples; });
      await observation.dispose();
      const sample = samples.find(sample => sample.open === "true")!;
      expect(samples.some(sample => sample.open === "false")).toBe(true);
      expect(sample).toBeDefined();
      expect(sample.y).toBeLessThan(-1);
      expect(sample.y).toBeGreaterThan(closedY);
      expect(sample.present).toBe("true");
      expect(sample.opacity).toBe("1");
      await expect.poll(translation).toBe(0);
    }

    expect(await header.boundingBox()).toEqual(headerBox);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.mouse.move(width - 1, 850);
    await expect(panel).toHaveAttribute("data-present", "false");
    await expect(panel).toBeHidden();
    await expect(panel).toHaveAttribute("inert", "");
    expect(await translation()).toBeCloseTo(closedY, 0);
    expect(errors).toEqual([]);
  });
}

test("reduced motion skips the slide and keeps keyboard recovery", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = page.locator('[aria-controls="header-navigation"]');
  const panel = page.locator("#header-navigation");
  await button.focus();
  await page.keyboard.press("ArrowDown");
  await expect(panel.getByRole("link", { name: "Services", exact: true })).toBeFocused();
  await expect(panel.locator('[class*="dropdownViewport"]')).toHaveCSS("transition-duration", "0s");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
});
