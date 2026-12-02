import { expect, test } from "@playwright/test";

for (const setup of [
  { width: 1363, height: 900, touch: false },
  { width: 768, height: 1024, touch: true },
  { width: 1024, height: 768, touch: true },
]) {
  test(`capsule is visible and stable before/after scrolling at ${setup.width}px`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: setup.width, height: setup.height }, hasTouch: setup.touch, isMobile: setup.touch });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
    await page.goto("/");
    const shell = page.locator("header[data-scrolled]");
    const capsule = page.locator('[data-home-entry="header"]');
    await expect(capsule).toHaveCSS("border-radius", "999px");
    await expect(capsule).toHaveCSS("border-top-width", "1px");
    await expect(capsule).toHaveCSS("border-top-color", "rgb(186, 201, 219)");
    await expect(capsule).toHaveCSS("background-color", "rgba(255, 255, 255, 0.9)");
    await expect(shell).toHaveCSS("position", "sticky");
    await expect(shell).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(capsule).toHaveCSS("transform", "none");
    const original = (await capsule.boundingBox())!;
    expect(original.width).toBe(Math.min(900, setup.width - 48));
    expect(original.x).toBe((setup.width - original.width) / 2);
    expect(original.y).toBe(16);
    expect(original.height).toBe(setup.width > 1240 ? 74 : 70);
    await expect(capsule).toHaveCSS("padding-top", "4px");
    await expect(capsule).toHaveCSS("padding-bottom", "4px");
    await expect(capsule).toHaveCSS("backdrop-filter", "blur(14px)");
    for (const control of await page.locator('button[aria-controls="header-navigation"], button[aria-controls="header-languages"]').all()) {
      const bounds = (await control.boundingBox())!;
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(bounds.y).toBeGreaterThan(original.y);
      expect(bounds.y + bounds.height).toBeLessThan(original.y + original.height);
    }
    const menu = page.locator('button[aria-controls="header-navigation"]');
    for (const y of [0, 1200, 400, 0]) {
      await page.evaluate(y => scrollTo({ top: y, behavior: "instant" }), y);
      await expect.poll(async () => (await capsule.boundingBox())?.y).toBe(original.y);
      await expect(capsule).toHaveCSS("background-color", "rgba(255, 255, 255, 0.9)");
      await expect(shell).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      if (setup.touch) await menu.tap(); else await menu.hover();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      const panel = page.locator('#header-navigation [class*="dropdownViewport"]');
      await expect(panel).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
      const bounds = (await panel.boundingBox())!;
      expect(bounds.y).toBeGreaterThanOrEqual(original.y + original.height);
      expect(bounds.x).toBeCloseTo(original.x, 0);
      expect(bounds.width).toBeCloseTo(original.width, 0);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(setup.height);
      await expect(panel.getByRole("link", { name: "Services", exact: true })).toBeVisible();
      await expect(panel.getByRole("link", { name: "Security", exact: true })).toBeVisible();
      await expect(panel.getByRole("link", { name: /Try BlueMind AI/ })).toBeVisible();
      if (!setup.touch) {
        await panel.getByRole("link", { name: "Services", exact: true }).hover();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await page.mouse.move(2, setup.height - 2);
      } else {
        await menu.tap();
      }
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator("#header-navigation")).toHaveAttribute("data-present", "false");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.locator('button[aria-controls="header-languages"]').click();
    await expect(page.locator("#header-languages")).toHaveAttribute("data-open", "true");
    await page.keyboard.press("Escape");
    await context.close();
  });
}

for (const width of [307, 390, 430]) {
  test(`phone header stays unchanged at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.locator("header[data-scrolled]")).toHaveCSS("position", "static");
    const inner = page.locator('[data-home-entry="header"]');
    await expect(inner).toHaveCSS("border-radius", "0px");
    await expect(inner).toHaveCSS("border-top-width", "0px");
    await expect(inner).toHaveCSS("transform", "none");
    expect(await inner.boundingBox()).toMatchObject({ x: 12, y: 0, width: width - 24, height: 64 });
    await expect(inner).toHaveCSS("padding-top", "4px");
    await expect(inner).toHaveCSS("padding-bottom", "8px");
  });
}
