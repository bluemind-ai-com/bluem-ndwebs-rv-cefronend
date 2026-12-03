import { expect, test, type Page } from "@playwright/test";
import { chatCopy } from "../../app/ask-ai/chat-copy";
import { chatUiCopy } from "../../app/ask-ai/chat-ui-copy";

const id = "aaaaaaaaaaaaaaaaaaaaaaaa";
const ids = [id, "bbbbbbbbbbbbbbbbbbbbbbbb", "cccccccccccccccccccccccc"];
const root = (page: Page) => page.locator("[data-ui-ready]");
const scroller = (page: Page) => page.locator('[class*="messageScroll"]');
const user = (page: Page) => page.locator('[class*="messageText"]').first();
const input = (page: Page) => page.locator("textarea");
const sample = {
  en: "Here is your website plan.", sv: "Här är planen för din webbplats.", ar: "هذه خطة موقعك مع BlueMind AI بسعر 15,000 SEK."
};
function markdown(locale: keyof typeof sample) {
  return `## ${sample[locale]}\n\n${sample[locale]}\n\n- **Business Website**: 15,000 SEK\n- ${sample[locale]}\n\n1. ${sample[locale]}\n2. BlueMind AI\n\n[Prices](https://bluemindwebservice.com/quote) | [Care](https://bluemindwebservice.com/care) | [Contact](https://bluemindwebservice.com/contact)\n\n| Website | Price | Languages | Pages | Timing |\n| --- | --- | --- | --- | --- |\n| Business Website | 15,000 SEK | 5 | 12 | 15–30 |\n\nhttps://example.com/${"long-path-".repeat(25)}`;
}
async function setup(page: Page, locale: keyof typeof sample = "en", existing = true, delay = 0) {
  await page.addInitScript(locale => {
    localStorage.setItem("bluemind-language", locale);
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (value: string) => { (window as any).copiedText = value; } } });
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
  }, locale);
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: ids.map((id, i) => ({ id, title: `Saved chat ${i + 1}` })) } }));
  await page.route("**/api/ai/conversations/*", async route => {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    await route.fulfill({ json: { conversation: { id: route.request().url().split("/").at(-1), title: "Saved chat 1", messages: [
      { id: "user-1", role: "user", content: sample[locale] },
      { id: "assistant-1", role: "assistant", content: markdown(locale) },
    ] } } });
  });
  await page.goto(`/ask-ai${existing ? `?conversation=${id}` : ""}`);
  const consent = page.getByRole("button", { name: /Reject all|Avvisa alla|رفض الكل/ });
  if (await consent.isVisible()) await consent.click();
  await expect(root(page)).toHaveAttribute("data-ui-ready", "true");
}

for (const locale of ["en", "sv", "ar"] as const) for (const width of [307, 768, 1363]) {
  test(`readable Markdown, directions and contained layout ${locale} ${width}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page, locale);
    await expect(user(page)).toBeVisible();
    await expect(user(page).locator("p")).toHaveCSS("color", "rgb(255, 255, 255)");
    const article = page.locator("article").filter({ has: page.locator("table") });
    await expect(article).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
    for (const tag of ["h2", "p", "li", "strong", "td"]) {
      await expect(article.locator(tag).first()).toHaveCSS("color", "rgb(20, 45, 78)");
    }
    await expect(input(page)).toHaveAttribute("dir", "auto");
    await input(page).fill(sample[locale]);
    await expect(input(page)).toHaveCSS("direction", locale === "ar" ? "rtl" : "ltr");
    expect(await input(page).evaluate(el => getComputedStyle(el).fontFamily)).toBe(await article.locator("p").first().evaluate(el => getComputedStyle(el).fontFamily));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await scroller(page).evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect(article.getByRole("link", { name: new RegExp(chatUiCopy[locale].prices) })).toHaveAttribute("target", "_blank");
    await expect(article.getByRole("region", { name: chatUiCopy[locale].table })).toBeVisible();
    await input(page).fill("");
    await scroller(page).evaluate(el => { el.scrollTop = 0; });
    await page.screenshot({ path: testInfo.outputPath(`chat-${locale}-${width}.png`) });
  });
}

test("restore loading does not flash welcome; full history and collapsed choice survive refresh", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1363, height: 950 });
  await setup(page, "en", true, 1200);
  await expect(page.locator('[data-conversation-loading="true"]')).toBeVisible();
  await expect(root(page)).toHaveAttribute("data-welcome", "false");
  await expect(user(page)).toBeVisible();
  const sidebar = page.locator("#ai-chat-sidebar");
  await expect(sidebar.getByRole("button", { name: /Saved chat/ })).toHaveCount(3);
  await page.screenshot({ path: testInfo.outputPath("sidebar-open.png") });
  await sidebar.getByRole("button", { name: chatCopy.en.collapseSidebar }).click();
  await expect(root(page)).toHaveAttribute("data-collapsed", "true");
  await page.reload();
  await expect(user(page)).toBeVisible();
  await expect(root(page)).toHaveAttribute("data-collapsed", "true");
  await expect(sidebar.getByRole("button", { name: /Saved chat/ })).toHaveCount(3);
  expect(await sidebar.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(sidebar.getByRole("link", { name: "Pricing", exact: true })).toHaveAttribute("title", "Pricing");
  await page.screenshot({ path: testInfo.outputPath("sidebar-collapsed.png") });
});

test("native share reports success, respects cancellation and copies on failure", async ({ page }) => {
  await setup(page);
  await expect(user(page)).toBeVisible();
  for (const [mode, text] of [["success", chatUiCopy.en.shared], ["cancel", chatUiCopy.en.shareCancelled], ["fail", chatUiCopy.en.shareCopied]]) {
    await page.evaluate(mode => Object.defineProperty(navigator, "share", { configurable: true, value: async (data: ShareData) => {
      (window as any).sharedText = data.text;
      if (mode === "cancel") throw new DOMException("Cancelled", "AbortError");
      if (mode === "fail") throw new Error("Unavailable");
    } }), mode);
    await page.getByRole("button", { name: chatCopy.en.share, exact: true }).click();
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as any).sharedText)).toContain("Business Website");
    if (mode === "fail") expect(await page.evaluate(() => (window as any).copiedText)).toContain("Business Website");
    else expect(await page.evaluate(() => (window as any).copiedText)).toBeUndefined();
  }
});

test("bare known paths become links, while code and unsafe URLs stay safe", async ({ page }) => {
  await setup(page);
  await expect(user(page)).toBeVisible();
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: { id, title: "Paths", messages: [
    { role: "assistant", content: "Prices: /quote, care: /care and contact: /contact.\n\n`/quote` and [unsafe](javascript:alert(1))" },
  ] } } }));
  await page.reload();
  const article = page.getByRole("article", { name: chatCopy.en.aiResponse, exact: true });
  for (const path of ["/quote", "/care", "/contact"]) await expect(article.locator(`a[href='${path}']`)).toHaveAttribute("target", "_blank");
  await expect(article.locator("code")).toHaveText("/quote");
  await expect(article.locator("code a")).toHaveCount(0);
  await expect(article.locator("a[href^='javascript:']")).toHaveCount(0);
});

test("streaming follows bottom, respects reading older content, and Stop preserves a new draft", async ({ page }) => {
  await page.addInitScript(() => {
    const fetchOriginal = window.fetch;
    window.fetch = async (...args) => {
      if (args[0] !== "/api/ai/chat") return fetchOriginal(...args);
      const body = new ReadableStream({ start(controller) { (window as any).chatStream = controller; } });
      return new Response(body, { headers: { "Content-Type": "application/x-ndjson" } });
    };
  });
  await setup(page, "en", false);
  await input(page).fill("A long answer please");
  await input(page).press("Enter");
  await expect(page.getByRole("button", { name: chatCopy.en.stopResponse, exact: true })).toBeVisible();
  const emit = async (text: string) => page.evaluate(text => (window as any).chatStream.enqueue(new TextEncoder().encode(JSON.stringify({ type: "delta", text }) + "\n")), text);
  await emit(Array(30).fill("A useful paragraph for testing the scroll position.\n\n").join(""));
  await expect(page.locator("article p").last()).toContainText("paragraph", { timeout: 30000 });
  await expect.poll(() => scroller(page).evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(3);
  await scroller(page).hover();
  await page.mouse.wheel(0, -1800);
  await expect(page.getByRole("button", { name: chatUiCopy.en.latest })).toBeVisible();
  const top = await scroller(page).evaluate(el => el.scrollTop);
  await emit("A later streamed paragraph that must not pull the reader down.\n\n");
  await page.waitForTimeout(600);
  expect(Math.abs(await scroller(page).evaluate(el => el.scrollTop) - top)).toBeLessThan(3);
  await input(page).fill("Keep this next question");
  await page.getByRole("button", { name: chatCopy.en.stopResponse, exact: true }).click();
  await expect(input(page)).toHaveValue("Keep this next question");
  await expect(page.getByRole("button", { name: chatCopy.en.stopResponse, exact: true })).not.toBeVisible();
  await expect(page.getByRole("article", { name: chatCopy.en.aiResponse, exact: true })).toContainText("paragraph");
});

test("history failure offers retry without resetting to a new conversation", async ({ page }) => {
  await setup(page, "en", true, 1000);
  await expect(user(page)).toBeVisible();
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ status: 503, json: { error: "unavailable" } }));
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: chatUiCopy.en.loadError })).toBeVisible();
  await expect(root(page)).toHaveAttribute("data-welcome", "false");
  await expect(page.locator("#ai-chat-sidebar").getByRole("button", { name: /Saved chat/ })).toHaveCount(3);
  await page.unroute("**/api/ai/conversations/*");
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: { id, title: "Recovered", messages: [{ role: "user", content: "Restored safely" }] } } }));
  await page.getByRole("button", { name: chatCopy.en.retry, exact: true }).click();
  await expect(user(page)).toContainText("Restored safely");
});

test("contracted mobile viewport keeps composer and send control visible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await expect(user(page)).toBeVisible();
  await input(page).fill("مرحبا BlueMind AI\nسؤال آخر");
  await input(page).focus();
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport!, "height", { configurable: true, value: 370 });
    window.visualViewport!.dispatchEvent(new Event("resize"));
  });
  const send = await page.getByRole("button", { name: chatCopy.en.sendMessage, exact: true }).boundingBox();
  expect(send!.y + send!.height).toBeLessThanOrEqual(370);
  expect((await input(page).boundingBox())!.y).toBeGreaterThanOrEqual(0);
});

test("safe links, localized copy/share and mobile history drawer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await expect(user(page)).toBeVisible();
  for (const [label, path] of [["View prices", "/quote"], ["Subscriptions", "/care"], ["Contact us", "/contact"]]) {
    const link = page.locator("article").getByRole("link", { name: new RegExp(label) });
    const opened = page.waitForEvent("popup");
    await link.click();
    const tab = await opened;
    await tab.waitForLoadState("domcontentloaded");
    expect(new URL(tab.url()).pathname).toBe(path);
    await tab.close();
    await expect(page).toHaveURL(new RegExp(`conversation=${id}`));
  }
  await page.getByRole("button", { name: chatCopy.en.copy, exact: true }).click();
  expect(await page.evaluate(() => (window as any).copiedText)).toContain("Business Website");
  await page.getByRole("button", { name: chatCopy.en.share, exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: chatUiCopy.en.shareCopied })).toBeVisible();
  await page.getByRole("button", { name: chatCopy.en.openSidebar, exact: true }).click();
  await expect(page.locator("#ai-chat-history")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#ai-chat-history")).not.toBeVisible();
});

test("failed send retains draft; Enter retry reuses user message, Shift+Enter stays multiline", async ({ page }) => {
  const requests: any[] = [];
  await page.route("**/api/ai/chat", async route => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 1) return route.fulfill({ status: 503, json: { error: "failed" } });
    await route.fulfill({ contentType: "application/x-ndjson", body: '{"type":"delta","text":"Response recovered."}\n{"type":"done"}\n' });
  });
  await setup(page, "en", false);
  await input(page).fill("My website idea");
  await input(page).press("Shift+Enter");
  expect(await input(page).inputValue()).toContain("\n");
  expect(requests).toHaveLength(0);
  await input(page).press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: /try|again/i })).toBeVisible();
  await expect(input(page)).toHaveValue("My website idea");
  await input(page).press("Enter");
  await expect(page.getByText("Response recovered.", { exact: true })).toBeVisible();
  await expect(page.locator('[class*="messageText"]')).toHaveCount(1);
  expect(requests).toHaveLength(2);
  expect(requests[0].messages).toEqual(requests[1].messages);
});

test("composer grows within limit and attachments disclose limits; latest button respects reading position", async ({ page }) => {
  await page.setViewportSize({ width: 307, height: 670 });
  await setup(page);
  await expect(user(page)).toBeVisible();
  await input(page).fill(Array(25).fill("Long line of text").join("\n"));
  expect((await input(page).boundingBox())!.height).toBeLessThanOrEqual(181);
  expect(await input(page).evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  await input(page).fill("");
  await scroller(page).hover();
  await page.mouse.wheel(0, -1500);
  await expect(page.getByRole("button", { name: chatUiCopy.en.latest })).toBeVisible();
  await page.getByRole("button", { name: chatUiCopy.en.latest }).click();
  await expect(page.getByRole("button", { name: chatUiCopy.en.latest })).not.toBeVisible();
  await page.getByRole("button", { name: chatCopy.en.addAttachment, exact: true }).click();
  await expect(page.getByText(/JPEG, PNG, WebP/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/JPEG, PNG, WebP/)).not.toBeVisible();
});
