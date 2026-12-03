import { expect, test, type Page } from "@playwright/test";
import { chatCopy } from "../../app/ask-ai/chat-copy";

const id = "aaaaaaaaaaaaaaaaaaaaaaaa";
const root = (page: Page) => page.locator('[data-public-chat="true"]');
const input = (page: Page) => page.locator("textarea");
const scroller = (page: Page) => page.locator('[class*="messageScroll"]');

async function setup(page: Page, width: number, existing = false, locale = "en") {
  await page.setViewportSize({ width, height: 844 });
  await page.addInitScript(locale => {
    localStorage.setItem("bluemind-language", locale);
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  }, locale);
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [{ id, title: "Keyboard test" }] } }));
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: { id, title: "Keyboard test", messages: [
    { role: "user", content: "Help me plan my website." },
    { role: "assistant", content: "Website planning details.\n\n".repeat(80) },
  ] } } }));
  await page.goto(`/ask-ai${existing ? `?conversation=${id}` : ""}`);
  await expect(root(page)).toHaveAttribute("data-ui-ready", "true");
  if (existing) await expect(page.locator("article").last()).toBeVisible();
}

// Models visual/layout viewport divergence, NOT a real operating-system keyboard.
async function viewport(page: Page, height: number, offsetTop = 0, scale = 1) {
  await page.evaluate(({ height, offsetTop, scale }) => {
    for (const [key, value] of Object.entries({ height, offsetTop, scale })) {
      Object.defineProperty(window.visualViewport!, key, { configurable: true, value });
    }
    window.visualViewport!.dispatchEvent(new Event("resize"));
    window.visualViewport!.dispatchEvent(new Event("scroll"));
  }, { height, offsetTop, scale });
}

async function expectLayout(page: Page, height: number, top = 0) {
  await expect.poll(async () => (await root(page).boundingBox())!.height).toBe(height);
  const header = (await page.locator('[class*="topbar"]').boundingBox())!;
  const form = (await page.locator("form").boundingBox())!;
  expect(header.y).toBe(top);
  expect(header.height).toBe(60);
  expect(Math.abs(form.y + form.height - top - height + 8)).toBeLessThan(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}

for (const width of [360, 390, 430]) test(`welcome viewport contraction, text growth, menu and restoration ${width}`, async ({ page }, info) => {
  await setup(page, width);
  await expect(page.locator("form")).toHaveAttribute("data-expanded", "false");
  expect((await page.locator("form").boundingBox())!.height).toBeLessThanOrEqual(64);
  await expectLayout(page, 844);
  await input(page).focus();
  await expect(input(page)).toHaveCSS("font-size", "16px");
  for (const height of [640, 500, 360, 500, 844, 430]) {
    await viewport(page, height);
    await expectLayout(page, height);
  }
  const long = Array.from({ length: 14 }, (_, i) => `Line ${i + 1}: BlueMind AI`).join("\n");
  await input(page).fill(long);
  await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(154);
  expect(await input(page).evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  const controls = await page.locator('form button[type="submit"]').boundingBox();
  const field = (await input(page).boundingBox())!;
  expect(controls!.y).toBeGreaterThanOrEqual(field.y + field.height);
  await page.screenshot({ path: info.outputPath("contracted-viewport.png") });
  await viewport(page, 280, 20);
  await expectLayout(page, 280, 20);
  await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(84);
  await expect.poll(() => input(page).evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop - parseFloat(getComputedStyle(el).paddingBottom))).toBeLessThan(3);
  await viewport(page, 844);
  await input(page).blur();
  await expect(input(page)).toHaveValue(long);
  await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(154);
  await page.getByRole("button", { name: chatCopy.en.openSidebar, exact: true }).click();
  await expect(root(page)).toHaveAttribute("data-mobile-menu", "open");
  await page.keyboard.press("Escape");
  await expect(root(page)).toHaveAttribute("data-mobile-menu", "closed");
  await expect(input(page)).not.toBeFocused();
  await expect(input(page)).toHaveValue(long);
  await input(page).fill("Short draft");
  await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(44);
  await input(page).fill("");
  await input(page).blur();
  await expect(page.locator("form")).toHaveAttribute("data-expanded", "false");
  await expectLayout(page, 844);
  await viewport(page, 420, 10, 2);
  expect((await root(page).boundingBox())!.height).toBe(844);
});

for (const locale of ["en", "ar", "sv"] as const) test(`reading position, send focus and draft direction ${locale}`, async ({ page }) => {
  await setup(page, 390, true, locale);
  await scroller(page).dispatchEvent("wheel", { deltaY: -500 });
  await scroller(page).evaluate(el => { el.scrollTop = 200; });
  await input(page).fill(locale === "ar" ? "مرحبا BlueMind AI 15,000 SEK" : locale === "sv" ? "Jag vill ha en webbplats" : "I need a website");
  await expect(input(page)).toHaveCSS("direction", locale === "ar" ? "rtl" : "ltr");
  const before = await scroller(page).evaluate(el => el.scrollTop);
  for (const height of [500, 360, 844]) {
    await viewport(page, height);
    await expectLayout(page, height);
    expect(await scroller(page).evaluate(el => el.scrollTop)).toBe(before);
  }
  let requests = 0;
  await page.route("**/api/ai/chat", async route => {
    requests++;
    await new Promise(resolve => setTimeout(resolve, 600));
    await route.fulfill({ contentType: "application/x-ndjson", body: '{"type":"delta","text":"Here is the next step."}\n{"type":"done"}\n' });
  });
  await viewport(page, 430);
  await page.getByRole("button", { name: chatCopy[locale].sendMessage, exact: true }).click();
  await expect(input(page)).toBeFocused();
  await expect(input(page)).toHaveValue("");
  await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(44);
  await expect(page.locator("article").last()).toContainText("Here is the next step.");
  expect(requests).toBe(1);
  expect(await scroller(page).evaluate(el => el.scrollTop)).toBe(before);
  await expect(page.locator('[class*="latestButton"]')).toBeVisible();
  await page.locator('[class*="latestButton"]').click();
  await expect.poll(() => scroller(page).evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(2);
  await viewport(page, 844);
  await expectLayout(page, 844);
});

test("landscape text limit and failed send retains draft without duplicate user message", async ({ page }) => {
  await setup(page, 667, true);
  await page.setViewportSize({ width: 667, height: 375 });
  await viewport(page, 250);
  await input(page).fill("My request\n".repeat(12));
  await expectLayout(page, 250);
  await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(54);
  await input(page).fill("Please help me plan my cafe");
  let requests = 0;
  await page.route("**/api/ai/chat", async route => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 503, json: { error: "Unavailable" } });
    await route.fulfill({ contentType: "application/x-ndjson", body: '{"type":"delta","text":"Recovered."}\n{"type":"done"}\n' });
  });
  await page.getByRole("button", { name: chatCopy.en.sendMessage, exact: true }).click();
  await expect(input(page)).toHaveValue("Please help me plan my cafe");
  await expect(page.getByRole("button", { name: chatCopy.en.retry, exact: true })).toBeVisible();
  await page.getByRole("button", { name: chatCopy.en.sendMessage, exact: true }).click();
  await expect(page.locator("article").last()).toContainText("Recovered.");
  await expect(page.locator('[class*="messageText"]').filter({ hasText: "Please help me plan my cafe" })).toHaveCount(1);
  expect(requests).toBe(2);
});

test("touch typing keeps the final line visible and tapping Send preserves focus", async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: process.env.BASE_URL || "http://localhost:3198", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await setup(page, 390);
    await input(page).tap();
    await viewport(page, 430);
    for (let i = 1; i <= 8; i++) {
      await input(page).pressSequentially(`Website detail ${i}`);
      await input(page).press("Enter");
    }
    await page.screenshot({ path: info.outputPath("touch-typed-lines.png") });
    await expect.poll(() => input(page).evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop - parseFloat(getComputedStyle(el).paddingBottom))).toBeLessThan(3);
    await expectLayout(page, 430);
    let requests = 0;
    await page.route("**/api/ai/chat", async route => {
      requests++;
      await route.fulfill({ contentType: "application/x-ndjson", body: '{"type":"delta","text":"Received."}\n{"type":"done"}\n' });
    });
    await page.getByRole("button", { name: chatCopy.en.sendMessage, exact: true }).tap();
    await expect(input(page)).toBeFocused();
    await expect(input(page)).toHaveValue("");
    await expect(page.locator("article").last()).toContainText("Received.");
    expect(requests).toBe(1);
    await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(44);
  } finally { await context.close(); }
});
