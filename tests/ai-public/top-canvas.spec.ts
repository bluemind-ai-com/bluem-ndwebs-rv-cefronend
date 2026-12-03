import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

const colors = {
  "/ask-ai": { hex: "#336095", rgb: "rgb(51, 96, 149)", pixel: [51, 96, 149] },
  "/security": { hex: "#174a87", rgb: "rgb(23, 74, 135)", pixel: [23, 74, 135] },
  "/templates": { hex: "#174a87", rgb: "rgb(23, 74, 135)", pixel: [23, 74, 135] },
} as const;
type Route = keyof typeof colors;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  });
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [] } }));
});

async function checkCanvas(page: Page, path: Route, checkTopPixel = true) {
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", colors[path].hex);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  await expect(page.locator('meta[name="viewport"]')).not.toHaveAttribute("content", /user-scalable=no|maximum-scale=1(?:,|$)/);
  await expect(page.locator("html")).toHaveCSS("background-color", colors[path].rgb);
  await expect(page.locator("body")).toHaveCSS("background-color", colors[path].rgb);
  if (path === "/ask-ai") await expect(page.locator('[data-public-chat]')).toHaveAttribute("data-ui-ready", "true");
  if (checkTopPixel) await expect.poll(async () => {
    const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const index = (info.width + Math.floor(info.width / 2)) * info.channels;
    return Math.max(...colors[path].pixel.map((value, channel) => Math.abs(data[index + channel] - value)));
  }, { message: "The painted top edge settles to the active route color" }).toBeLessThanOrEqual(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const width of [360, 390, 430]) for (const path of Object.keys(colors) as Route[]) {
  test(`route canvas and safe content on direct entry and refresh ${path} ${width}`, async ({ page, browserName }, info) => {
    await page.setViewportSize({ width, height: 844 });
    // Test actual CSS env() insets via Chromium; this is not native Safari chrome.
    if (browserName === "chromium") {
      const session = await page.context().newCDPSession(page);
      await session.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 54, bottom: 34, left: 0, right: 0 } });
    }
    const response = await page.goto(path);
    const html = await response!.text();
    expect(html).toContain(`content="${colors[path].hex}"`);
    expect(html).toContain("viewport-fit=cover");
    await checkCanvas(page, path);
    const controls = path === "/ask-ai" ? page.locator('[class*="topbar"] button').first() : page.locator('header [class*="headerInner"]');
    const before = (await controls.boundingBox())!;
    expect(before.y).toBeGreaterThanOrEqual(browserName === "chromium" ? 54 : 0);
    await page.reload();
    await checkCanvas(page, path);
    expect((await controls.boundingBox())!.y).toBeCloseTo(before.y, 0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.screenshot({ path: info.outputPath(`${path.slice(1)}-${width}.png`) });
  });
}

test("tablet and desktop keep their existing full-width canvas", async ({ page }) => {
  for (const width of [768, 1363]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of Object.keys(colors) as Route[]) {
      await page.goto(path);
      await checkCanvas(page, path);
    }
  }
});

test("client navigation, Back and Forward restore each route's own canvas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ask-ai");
  await checkCanvas(page, "/ask-ai");
  await page.getByRole("button", { name: "Open sidebar", exact: true }).click();
  await page.locator('#ai-chat-history a[href="/security"]').click();
  await expect(page).toHaveURL(/\/security$/);
  await checkCanvas(page, "/security");
  await page.locator('button[aria-controls="header-navigation"]').click();
  await page.locator('#header-navigation a[href="/templates"]').click();
  await expect(page).toHaveURL(/\/templates$/);
  await checkCanvas(page, "/templates");
  await page.goBack();
  await expect(page).toHaveURL(/\/security$/);
  // Back restores reading position, so verify the browser canvas, not a scrolled gradient pixel.
  await checkCanvas(page, "/security", false);
  await page.goBack();
  await expect(page).toHaveURL(/\/ask-ai$/);
  await checkCanvas(page, "/ask-ai");
  await page.goForward();
  await expect(page).toHaveURL(/\/security$/);
  await checkCanvas(page, "/security", false);
  await page.locator('[data-site-footer] a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#174a87");
  await expect(page.locator(".blue-top-ambient, .ai-ambient")).toHaveCount(0);
});
