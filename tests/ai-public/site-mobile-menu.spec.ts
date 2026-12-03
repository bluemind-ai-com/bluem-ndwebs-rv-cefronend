import { expect, test } from "@playwright/test";

for (const locale of ["en", "ar", "sv"]) for (const width of [360, 390, 430]) {
  test(`right-side site menu ${locale} ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(locale => {
      localStorage.setItem("bluemind-language", locale);
      localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
    }, locale);
    await page.goto("/services");
    const root = page.locator("[data-site-menu]");
    const trigger = page.locator("[data-site-menu-trigger]");
    const menu = page.locator("#mobile-site-navigation");
    const panel = root.locator(":scope > div").last();
    await trigger.click();
    await expect(root).toHaveAttribute("data-site-menu", "open");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(menu.locator("nav a")).toHaveCount(11);
    const box = (await panel.boundingBox())!;
    expect(box.width).toBe(width);
    expect(box.x).toBeCloseTo(-width * .8, 0);
    await expect(panel).toHaveCSS("border-top-right-radius", "32px");
    await expect(panel).toHaveCSS("border-top-left-radius", "0px");
    expect(await menu.locator("nav a").evaluateAll(els => els.map(el => el.getAttribute("href")))).toEqual(["/", "/quote", "/care", "/services", "/templates", "/how-we-work", "/about", "/contact", "/faq", "/security", "/ask-ai"]);
    await page.screenshot({ path: info.outputPath("site-menu.png") });
    await page.keyboard.press("Escape");
    await expect(root).toHaveAttribute("data-site-menu", "closed");
    await expect(trigger).toBeFocused();
    await page.evaluate(() => window.scrollTo(0, 800));
    await page.waitForTimeout(500);
    const scroll = await page.evaluate(() => scrollY);
    const triggerBox = (await trigger.boundingBox())!;
    await page.mouse.click(triggerBox.x + triggerBox.width / 2, triggerBox.y + triggerBox.height / 2);
    await expect(root).toHaveAttribute("data-site-menu", "open");
    await page.mouse.click(width * .1, 200);
    await expect(root).toHaveAttribute("data-site-menu", "closed");
    expect(await page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
    await trigger.click();
    await expect(root).toHaveAttribute("data-site-menu", "open");
    await page.mouse.move(40, 260);
    await page.mouse.down();
    await page.mouse.move(180, 260, { steps: 6 });
    expect((await panel.boundingBox())!.x).toBeGreaterThan(-width * .8 + 50);
    await page.mouse.up();
    await expect(root).toHaveAttribute("data-site-menu", "closed");
    await trigger.click();
    await menu.locator('a[href="/about"]').click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(root).toHaveAttribute("data-site-menu", "closed");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.reload();
    await expect(root).toHaveAttribute("data-site-menu", "closed");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await trigger.click();
    await expect(root).toHaveAttribute("data-site-menu", "open");
    await page.keyboard.press("Escape");
    await expect(root).toHaveAttribute("data-site-menu", "closed");
  });
}

for (const width of [768, 1363]) test(`existing desktop/tablet navigation remains ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1024 });
  await page.goto("/about");
  await page.locator("[data-site-menu-trigger]").click();
  await expect(page.locator("[data-site-menu]")).toHaveAttribute("data-active", "false");
  await expect(page.locator("#header-navigation")).toBeVisible();
  await expect(page.locator("#mobile-site-navigation")).toBeHidden();
});
