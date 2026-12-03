import { expect, test, type Page } from "@playwright/test";
import { chatCopy } from "../../app/ask-ai/chat-copy";

const root = (page: Page) => page.locator('[data-public-chat="true"]');
const ids = ["aaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbb", "cccccccccccccccccccccccc"];
async function seed(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  });
}

for (const width of [360, 390, 430, 500]) test(`connected mobile suggestions, focus and stable composer ${width}`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 844 });
  await seed(page);
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [] } }));
  let sends = 0;
  await page.route("**/api/ai/chat", route => { sends++; return route.abort(); });
  await page.goto("/ask-ai");
  await expect(root(page)).toHaveAttribute("data-ui-ready", "true");
  const suggestions = page.locator('[class*="mobileSuggestions"]');
  const chips = suggestions.getByRole("button");
  const input = page.locator("textarea");
  await expect(chips).toHaveCount(3);
  for (const chip of await chips.all()) {
    await expect(chip).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(chip).toHaveCSS("border-top-width", "0px");
    await expect(chip).toHaveCSS("text-align", "left");
    expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const last = (await chips.last().boundingBox())!;
  const form = (await page.locator("form").boundingBox())!;
  expect(form.y - last.y - last.height).toBeGreaterThanOrEqual(20);
  expect(form.y - last.y - last.height).toBeLessThan(40);
  await page.screenshot({ path: info.outputPath("welcome.png") });
  for (let i = 0; i < 3; i++) {
    await input.fill("");
    await expect(suggestions).toHaveCSS("opacity", "1");
    const text = (await chips.nth(i).innerText()).trim();
    await chips.nth(i).click();
    await expect(input).toHaveValue(text);
    await expect(input).toBeFocused();
    expect(await input.evaluate(el => (el as HTMLTextAreaElement).selectionStart)).toBe(text.length);
    await expect(suggestions).toHaveCSS("opacity", "0");
    await expect(suggestions).toHaveAttribute("inert", "");
    expect((await page.locator("form").boundingBox())!.y + (await page.locator("form").boundingBox())!.height).toBeCloseTo(836, 0);
  }
  for (const value of ["text", "", "paste content", "   \n ", "x", ""]) await input.fill(value);
  await expect(suggestions).toHaveCSS("opacity", "1");
  await input.fill(" \n ");
  await expect(suggestions).toHaveAttribute("data-hidden", "false");
  await expect(page.locator('form button[type="submit"]')).toBeDisabled();
  expect(sends).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await input.fill("Reduced motion");
  await expect(suggestions).toHaveCSS("transition-duration", "0s");
});

for (const stop of [false, true]) test(`early send waits for history identity and preserves list (stop=${stop})`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/ai/conversations", async route => {
    await gate;
    await route.fulfill({ json: { conversations: ids.map((id, i) => ({ id, title: `Previous chat ${i + 1}` })) } });
  });
  let sends = 0;
  await page.route("**/api/ai/chat", route => {
    sends++;
    return route.fulfill({ contentType: "application/x-ndjson", body: '{"type":"delta","text":"Ready to help."}\n{"type":"done"}\n' });
  });
  await page.goto("/ask-ai");
  await expect(root(page)).toHaveAttribute("data-ui-ready", "true");
  await page.locator("textarea").fill("Plan my website");
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('article [class*="messageText"]')).toContainText("Plan my website");
  await expect(page.getByRole("status", { name: chatCopy.en.thinking })).toBeVisible();
  expect(sends).toBe(0);
  if (stop) await page.getByRole("button", { name: chatCopy.en.stopResponse, exact: true }).click();
  release();
  await expect(page.locator('#ai-chat-sidebar [class*="historyItem"]')).toHaveCount(4);
  if (!stop) await expect(page.locator('[class*="markdown"]')).toContainText("Ready to help.");
  else await expect(page.getByText(chatCopy.en.errors.stopped, { exact: true })).toBeVisible();
  expect(sends).toBe(stop ? 0 : 1);
  await page.getByRole("button", { name: chatCopy.en.openSidebar, exact: true }).click();
  await expect(page.locator('#ai-chat-history [class*="historyItem"]')).toHaveCount(0);
  await page.setViewportSize({ width: 1024, height: 844 });
  await expect(page.locator('#ai-chat-sidebar')).toBeVisible();
  await expect(page.locator('#ai-chat-sidebar [class*="historyItem"]')).toHaveCount(4);
});

test("all rich text descendants retain a readable chat-owned palette", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [{ id: ids[0], title: "Rich text" }] } }));
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: { id: ids[0], title: "Rich text", messages: [
    { role: "user", content: "BlueMind AI 15,000 SEK https://example.com" },
    { role: "assistant", content: "#### Heading\n\nText **bold** *emphasis* ~~deleted~~ `code`\n\n> Quoted text\n\n1. Ordered\n2. Another\n\n- Unordered\n\n[Prices](/quote)\n\n```js\nconst x = 1;\n```\n\n| Name | Price |\n| --- | --- |\n| Business | 15,000 SEK |" },
  ] } } }));
  await page.goto(`/ask-ai?conversation=${ids[0]}`);
  const markdown = page.locator('[class*="markdown"]');
  await expect(markdown.locator("h4")).toBeVisible();
  for (const tag of ["h4", "p", "strong", "em", "del", "code", "blockquote", "li", "td", "th", "bdi"]) {
    await expect(markdown.locator(tag).first()).toHaveCSS("color", "rgb(20, 45, 78)");
  }
  const colors = await page.locator('[class*="messageText"]').evaluate(el => [el, ...el.querySelectorAll("*")].map(node => getComputedStyle(node).color));
  expect(colors.every(color => color === "rgb(255, 255, 255)")).toBe(true);
  await expect(markdown.locator("a")).toHaveCSS("text-decoration-line", "underline");
  expect(await markdown.locator("li").first().evaluate(el => getComputedStyle(el, "::marker").color)).toBe("rgb(20, 45, 78)");
});
