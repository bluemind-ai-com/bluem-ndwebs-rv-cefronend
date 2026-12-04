import { expect, test, type Page } from "@playwright/test";

test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const header = (page: Page) => page.locator(".site-ambient-shell > header[data-scrolled]");
const capsule = (page: Page) => header(page).locator('[data-home-entry="header"]');
const menu = (page: Page) => header(page).locator('[data-site-menu-trigger]');
const language = (page: Page) => header(page).locator('button[aria-controls="header-languages"]');

async function setup(page: Page, locale = "en") {
  await page.addInitScript(locale => {
    localStorage.setItem("bluemind-language", locale);
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  }, locale);
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [] } }));
}

async function checkCapsule(page: Page, width: number, safeTop = 0) {
  await page.evaluate(() => document.fonts.ready);
  await expect(header(page)).toHaveCount(1);
  await expect(header(page)).toHaveCSS("position", "sticky");
  await expect(capsule(page)).toHaveCSS("border-radius", "999px");
  await expect(capsule(page)).toHaveCSS("background-color", "rgba(255, 255, 255, 0.9)");
  await expect(capsule(page)).toHaveCSS("border-top-color", "rgb(186, 201, 219)");
  await expect(capsule(page)).toHaveCSS("overflow", "visible");
  const box = (await capsule(page).boundingBox())!;
  expect(box.x).toBeCloseTo(12, 0);
  expect(box.width).toBeCloseTo(width - 24, 0);
  expect(box.y).toBeCloseTo(safeTop + 8, 0);
  expect(box.height).toBeLessThanOrEqual(58);
  const brand = (await capsule(page).locator(':scope > a[href="/"]').boundingBox())!;
  const logo = (await capsule(page).locator('[data-bluemind-logo]').boundingBox())!;
  const name = capsule(page).getByText('BlueMind', { exact: true });
  expect(logo.x + logo.width).toBeLessThan((await name.boundingBox())!.x);
  await expect(name).toHaveCSS('font-family', /Playfair Display/);
  const lang = (await language(page).boundingBox())!;
  const button = (await menu(page).boundingBox())!;
  expect(brand.x).toBeGreaterThan(box.x);
  expect(brand.x + brand.width).toBeLessThanOrEqual(lang.x - 3);
  expect(lang.x + lang.width).toBeLessThanOrEqual(button.x - 3);
  expect(button.x + button.width).toBeLessThan(box.x + box.width);
  for (const control of [brand, lang, button]) {
    expect(control.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(control.y + control.height / 2 - box.y - box.height / 2)).toBeLessThan(1);
  }
  expect(lang.width).toBe(46);
  expect(lang.height).toBe(46);
  expect(button.width).toBe(lang.width);
  expect(button.height).toBe(lang.height);
  await expect(language(page).locator('span').first()).toBeHidden();
  await expect(menu(page).locator('span').first()).toBeHidden();
  await expect(language(page).locator('svg').first()).toBeVisible();
  await expect(menu(page).locator('svg').last().locator('path')).toHaveAttribute('d', 'M2 8H22M9 16H22');
  await expect(menu(page).locator('svg').last()).toHaveCSS('transform', 'none');
  for (const control of [language(page), menu(page)]) {
    await expect(control).toHaveCSS('border-radius', '999px');
    await expect(control).toHaveCSS('border-top-color', 'rgb(42, 70, 110)');
  }
  await expect(header(page).getByText(/^Web Service$/i)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const locale of ["en", "ar", "sv"]) for (const width of [320, 360, 390, 430]) {
  test(`mobile capsule, sticky controls and menus ${locale} ${width}`, async ({ page, browserName }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const safeTop = browserName === "chromium" ? 54 : 0;
    if (safeTop) {
      const session = await page.context().newCDPSession(page);
      await session.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: safeTop, bottom: 34, left: 0, right: 0 } });
    }
    await setup(page, locale);
    await page.goto("/about");
    await expect(page.locator("body")).toHaveAttribute("data-locale", locale);
    await checkCapsule(page, width, safeTop);
    expect((await page.locator("h1").boundingBox())!.y).toBeGreaterThan((await header(page).boundingBox())!.height);
    await page.reload();
    await checkCapsule(page, width, safeTop);
    await page.screenshot({ path: info.outputPath(`header-${locale}-${width}.png`) });
    await page.evaluate(() => scrollTo({ top: 550, behavior: "instant" }));
    await expect(header(page)).toHaveAttribute("data-scrolled", "true");
    await checkCapsule(page, width, safeTop);
    await menu(page).tap();
    const panel = page.locator('#mobile-site-navigation');
    await expect(menu(page)).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toBeVisible();
    const panelBox = (await panel.boundingBox())!;
    expect(panelBox.y).toBe(0);
    expect(panelBox.x).toBeGreaterThanOrEqual(0);
    expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(width);
    await page.locator('#mobile-site-navigation a[href="/security"]').scrollIntoViewIfNeeded();
    await expect(page.locator('#mobile-site-navigation a[href="/security"]')).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-site-menu]')).toHaveAttribute('data-site-menu', 'closed');
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await language(page).tap();
    const choices = page.locator('#header-languages [role="menuitemradio"]');
    await expect(choices).toHaveCount(3);
    for (const choice of await choices.all()) await expect(choice).toBeInViewport();
    const nextLocale = locale === "en" ? "sv" : "en";
    await choices.nth(nextLocale === "en" ? 0 : 1).tap();
    await expect(page.locator("body")).toHaveAttribute("data-locale", nextLocale);
    await checkCapsule(page, width, safeTop);
    await menu(page).tap();
    await page.locator('#mobile-site-navigation a[href="/services"]').tap();
    await expect(page).toHaveURL(/\/services$/);
    await checkCapsule(page, width, safeTop);
  });
}

test("shared marketing routes retain the capsule; AI never renders a site header", async ({ page }) => {
  test.setTimeout(120000);
  await setup(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/services", "/how-we-work", "/about", "/contact", "/templates", "/templates/morrow", "/security", "/faq", "/quote", "/care", "/about-bluemind-ai", "/privacy", "/cookies", "/security-policy"]) {
    expect((await page.goto(path))!.ok(), path).toBe(true);
    await checkCapsule(page, 390);
  }
  await page.goto("/ask-ai");
  const response = await page.reload();
  expect(await response!.text()).not.toContain('aria-controls="header-navigation"');
  await expect(header(page)).toHaveCount(0);
  await expect(page.locator('[data-public-chat]')).toHaveAttribute("data-ui-ready", "true");
  const trigger = page.getByRole("button", { name: "Open sidebar", exact: true });
  await expect(trigger).toHaveCSS("width", "48px");
  expect((await page.locator('[data-public-chat]').boundingBox())!.y).toBe(0);
  await trigger.tap();
  await page.locator('#ai-chat-history a[href="/security"]').tap();
  await expect(page).toHaveURL(/\/security$/);
  await checkCapsule(page, 390);
  await menu(page).tap();
  await page.locator('#mobile-site-navigation a[href="/ask-ai"]').tap();
  await expect(page).toHaveURL(/\/ask-ai$/);
  await expect(header(page)).toHaveCount(0);
  await expect(trigger).toBeVisible();
});

test("tablet and desktop keep the released capsule dimensions", async ({ page }) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[768, 70], [1363, 74]]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/about");
    await page.evaluate(() => document.fonts.ready);
    const box = (await capsule(page).boundingBox())!;
    expect(box.width).toBe(Math.min(900, width - 48));
    expect(box.y).toBe(16);
    expect(box.height).toBe(height);
    await expect(capsule(page)).toHaveCSS("border-radius", "999px");
    await page.evaluate(() => scrollTo({ top: 500, behavior: "instant" }));
    await expect.poll(async () => (await header(page).boundingBox())!.y).toBe(0);
  }
});

test("short phones can reach the last menu link in every language", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page);
  const safeTop = browserName === "chromium" ? 54 : 0;
  if (safeTop) {
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: safeTop, bottom: 34, left: 0, right: 0 } });
  }
  await page.goto("/about");
  for (const [index, locale] of [[0, "en"], [1, "sv"], [2, "ar"]] as const) {
    await language(page).tap();
    await page.locator('#header-languages button').nth(index).tap();
    await expect(page.locator("body")).toHaveAttribute("data-locale", locale);
    await checkCapsule(page, 320, safeTop);
    await menu(page).tap();
    const lastLink = page.locator('#mobile-site-navigation a[href="/security"]');
    await lastLink.scrollIntoViewIfNeeded();
    await expect(lastLink).toBeInViewport();
    const panel = (await page.locator('#mobile-site-navigation').boundingBox())!;
    expect(panel.y + panel.height).toBeLessThanOrEqual(568);
    await lastLink.tap();
    await expect(page).toHaveURL(/\/security$/);
    await checkCapsule(page, 320, safeTop);
  }
});
