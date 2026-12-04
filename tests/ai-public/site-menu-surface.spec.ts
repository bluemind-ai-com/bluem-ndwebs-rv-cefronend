import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const surface = "rgb(249, 250, 251)";
const routes = [["/", "#ffffff"], ["/security", "#174a87"], ["/templates", "#174a87"]] as const;

async function checkSurface(page: Page, width: number, height: number) {
  const root = page.locator('[data-site-menu]');
  const menu = page.locator('#mobile-site-navigation');
  const panel = root.locator(':scope > div').last();
  const scrim = panel.locator(':scope > button');
  await expect(root).toHaveAttribute('data-site-menu', 'open');
  for (const element of [page.locator('html'), page.locator('body'), menu]) await expect(element).toHaveCSS('background-color', surface);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f9fafb');
  for (const element of [menu, panel, scrim]) {
    const box = (await element.boundingBox())!;
    expect(box.y).toBeCloseTo(0, 0);
    expect(box.height).toBeCloseTo(height, 0);
  }
  const box = (await panel.boundingBox())!;
  expect(box.width).toBe(width);
  expect(box.x).toBeCloseTo(-Math.min(width * .8, 360), 0);
  for (const y of [2, height / 2, height - 2]) {
    expect(await scrim.evaluate((el, y) => document.elementFromPoint(2, y) === el, y)).toBe(true);
  }
  const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixel = (x: number, y: number) => Array.from(data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3));
  for (const y of [2, Math.floor(height / 2), height - 2]) expect(pixel(width - 2, y)).toEqual([249, 250, 251]);
  // Even a white page must be dimmed all the way to the panel's bottom edge.
  pixel(2, height - 2).forEach((value, index) => expect(value).toBeLessThanOrEqual([210, 215, 222][index]));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const [locale, width] of [["en", 390], ["ar", 360], ["sv", 430]] as const) {
  for (const [path, color] of routes) test(`continuous site menu ${locale} ${width} ${path}`, async ({ page, browserName }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(locale => {
      localStorage.setItem('bluemind-language', locale);
      localStorage.setItem('bluemind-cookie-consent', JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
    }, locale);
    if (browserName === 'chromium') {
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 54, bottom: 34, left: 0, right: 0 } });
    }
    await page.goto(path);
    const trigger = page.locator('[data-site-menu-trigger]');
    const root = page.locator('[data-site-menu]');
    const menu = page.locator('#mobile-site-navigation');
    await expect(trigger).toHaveAttribute('aria-controls', 'mobile-site-navigation');
    for (const scroll of [0, 650]) {
      await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), scroll);
      const position = await page.evaluate(() => scrollY);
      const triggerBox = (await trigger.boundingBox())!;
      expect(triggerBox.y).toBeGreaterThanOrEqual(0);
      expect(triggerBox.y + triggerBox.height).toBeLessThan(844);
      await page.touchscreen.tap(triggerBox.x + triggerBox.width / 2, triggerBox.y + triggerBox.height / 2);
      expect(await root.evaluate(el => Number.parseFloat((el as HTMLElement).style.getPropertyValue('--site-menu-scroll')))).toBeCloseTo(position, 0);
      await checkSurface(page, width, 844);
      await page.screenshot({ path: info.outputPath(`menu-${scroll}.png`) });
      await page.mouse.click(2, 842);
      await expect(root).toHaveAttribute('data-site-menu', 'closed');
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', color);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      expect(await page.evaluate(() => scrollY)).toBeCloseTo(position, 0);
    }
    await trigger.tap();
    for (const height of [568, 844, 568]) {
      await page.setViewportSize({ width, height });
      await checkSurface(page, width, height);
    }
    const last = menu.locator('nav a').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    const lastBox = (await last.boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(568 - (browserName === 'chromium' ? 34 : 12));
    await page.screenshot({ path: info.outputPath('menu-short-bottom.png') });
    await page.keyboard.press('Escape');
    await expect(root).toHaveAttribute('data-site-menu', 'closed');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', color);
    await page.reload();
    await expect(root).toHaveAttribute('data-active', 'false');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', color);
  });
}
