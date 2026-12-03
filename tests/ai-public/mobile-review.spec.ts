import { expect, test, type Page } from "@playwright/test";
import { chatCopy } from "../../app/ask-ai/chat-copy";

const root = (page: Page) => page.locator('[data-public-chat="true"]');
const input = (page: Page) => page.locator("textarea");
const menuButton = (page: Page) => page.getByRole("button", { name: chatCopy.en.openSidebar, exact: true });
const scroller = (page: Page) => page.locator('[class*="messageScroll"]');

async function setup(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  });
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [] } }));
  await page.goto("/ask-ai");
  await expect(root(page)).toHaveAttribute("data-ui-ready", "true");
}

for (const width of [844, 932]) test(`phone landscape keeps the complete composer and mobile menu ${width}`, async ({ browser, baseURL }, info) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await setup(page);
    await input(page).fill("Preserve this draft when rotating");
    await menuButton(page).tap();
    await expect(root(page)).toHaveAttribute("data-mobile-menu", "open");
    await page.setViewportSize({ width, height: 390 });
    await expect(root(page)).toHaveAttribute("data-mobile-menu", "open");
    await page.keyboard.press("Escape");
    await expect(root(page)).toHaveAttribute("data-mobile-menu", "closed");
    await expect(page.locator("#ai-chat-sidebar")).toBeHidden();
    await expect(menuButton(page)).toBeVisible();
    await expect(input(page)).toHaveValue("Preserve this draft when rotating");
    await expect(input(page)).toHaveCSS("font-size", "16px");
    const check = async (height: number) => {
      const form = (await page.locator("form").boundingBox())!;
      expect(form.y).toBeGreaterThanOrEqual(60);
      expect(form.y + form.height).toBeLessThanOrEqual(height);
      expect((await page.locator('[class*="topbar"]').boundingBox())!.y).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      for (const button of await page.locator("form button").all()) {
        const box = (await button.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    };
    await check(390);
    await input(page).fill("Website requirements\n".repeat(12));
    await input(page).tap();
    // Simulated available viewport, not a physical phone keyboard.
    await page.evaluate(() => {
      Object.defineProperty(visualViewport!, "height", { configurable: true, value: 250 });
      visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect.poll(async () => (await root(page).boundingBox())!.height).toBe(250);
    await check(250);
    await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(54);
    await page.screenshot({ path: info.outputPath("landscape-composer.png") });
    await page.getByRole("button", { name: chatCopy.en.addAttachment, exact: true }).tap();
    const attachment = page.getByRole("menu", { name: chatCopy.en.addAttachment, exact: true });
    await expect(attachment).toBeVisible();
    expect((await attachment.boundingBox())!.y).toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      Object.defineProperty(visualViewport!, "height", { configurable: true, value: 390 });
      visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect.poll(async () => (await input(page).boundingBox())!.height).toBe(154);
    await check(390);
  } finally { await context.close(); }
});

test("tablet with a contracted viewport does not become a phone layout", async ({ browser, baseURL }) => {
  // setViewportSize also resets Playwright's emulated screen; configure the
  // contracted viewport and unchanged physical screen together instead.
  const context = await browser.newContext({ baseURL, viewport: { width: 820, height: 450 }, screen: { width: 820, height: 1180 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await setup(page);
    await expect(page.locator("#ai-chat-sidebar")).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(visualViewport!, "height", { configurable: true, value: 320 });
      visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect(page.locator("#ai-chat-sidebar")).toBeVisible();
    await expect(menuButton(page)).toBeHidden();
  } finally { await context.close(); }
});

for (const readingEarlier of [false, true]) test(`reply completed behind menu resumes only a pinned reader (${readingEarlier})`, async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      const original = window.fetch;
      window.fetch = async (...args) => {
        if (args[0] !== "/api/ai/chat") return original(...args);
        const stream = new ReadableStream({ start(controller) { (window as any).reviewStream = controller; } });
        return new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } });
      };
    });
    await setup(page);
    await input(page).fill("Please show a detailed website plan");
    await page.locator('form button[type="submit"]').tap();
    await expect.poll(() => page.evaluate(() => Boolean((window as any).reviewStream))).toBe(true);
    const emit = (text: string, done = false) => page.evaluate(({ text, done }) => {
      const stream = (window as any).reviewStream;
      stream.enqueue(new TextEncoder().encode(JSON.stringify({ type: "delta", text }) + "\n"));
      if (done) { stream.enqueue(new TextEncoder().encode('{"type":"done"}\n')); stream.close(); }
    }, { text, done });
    await emit("A useful planning paragraph.\n\n".repeat(32));
    await expect(page.locator('[class*="markdown"]')).toContainText("planning paragraph");
    await expect.poll(() => scroller(page).evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(3);
    if (readingEarlier) {
      await scroller(page).dispatchEvent("wheel", { deltaY: -500 });
      await scroller(page).evaluate(el => { el.scrollTop = 100; });
      await expect(page.locator('[class*="latestButton"]')).toBeVisible();
    }
    const before = await scroller(page).evaluate(el => el.scrollTop);
    await menuButton(page).tap();
    await expect(root(page)).toHaveAttribute("data-mobile-menu", "open");
    await emit("More useful details.\n\n".repeat(20) + "Completed while menu was open.", true);
    await expect(page.locator('[class*="markdown"]')).toContainText("Completed while menu was open.");
    await expect(page.locator('form button[type="submit"]')).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(root(page)).toHaveAttribute("data-mobile-menu", "closed");
    if (readingEarlier) {
      expect(await scroller(page).evaluate(el => el.scrollTop)).toBe(before);
      await expect(page.locator('[class*="latestButton"]')).toBeVisible();
    } else {
      await expect.poll(() => scroller(page).evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(3);
      await expect(page.locator('[class*="latestButton"]')).toHaveCount(0);
    }
  } finally { await context.close(); }
});

test("Arabic replies led by English package names keep RTL lists and intact numeric ranges", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = "aaaaaaaaaaaaaaaaaaaaaaaa";
  const arabicBody = Array(8).fill(chatCopy.ar.heading).join(" ");
  const answer = `- **Business Website**: ${arabicBody}\n\n5\u201310 / 15-30 / 20\u201440\n\n[Prices](/quote)`;
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: { id, title: "Mixed-language review", messages: [
    { role: "user", content: `BlueMind AI ${arabicBody}` },
    { role: "assistant", content: answer },
    { role: "assistant", content: `Business Website offers booking features and payment options. Arabic label: ${chatCopy.ar.sendMessage}` },
    { role: "assistant", content: `Business Website erbjuder en webbplats med bokningar och betalning. Arabisk etikett: ${chatCopy.ar.sendMessage}` },
  ] } } }));
  await setup(page);
  await page.goto(`/ask-ai?conversation=${id}`);
  const replies = page.getByRole("article", { name: chatCopy.en.aiResponse, exact: true });
  await expect(replies).toHaveCount(3);
  await expect(replies.nth(0)).toHaveAttribute("dir", "rtl");
  await expect(replies.nth(0).locator("li")).toHaveCSS("direction", "rtl");
  await expect(replies.nth(1)).toHaveAttribute("dir", "ltr");
  await expect(replies.nth(2)).toHaveAttribute("dir", "ltr");
  await expect(page.locator('[class*="messageText"]')).toHaveCSS("direction", "rtl");
  for (const range of ["5\u201310", "15-30", "20\u201440"]) {
    const isolated = replies.first().locator("bdi").filter({ hasText: new RegExp(`^${range}$`) });
    await expect(isolated).toHaveCount(1);
    await expect(isolated).toHaveCSS("direction", "ltr");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
