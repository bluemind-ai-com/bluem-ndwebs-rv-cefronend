import { expect, test, type Page } from "@playwright/test";
import { chatCopy } from "../../app/ask-ai/chat-copy";

const id = "aaaaaaaaaaaaaaaaaaaaaaaa";
const titles = ["خطة موقع المطعم مع BlueMind AI والحجوزات الإلكترونية", "Website planning and online booking for a growing business", "En webbplats för restaurangen och bokningar online"];
const paths = ["/", "/quote", "/care", "/services", "/templates", "/how-we-work", "/about", "/contact", "/faq", "/security"];
const conceptNames = { en: "Website Concepts", sv: "Webbplatskoncept", ar: "نماذج المواقع" };
const root = (page: Page) => page.locator('[data-public-chat="true"]');

async function setup(page: Page, locale: "en" | "sv" | "ar", existing = false) {
  await page.addInitScript(locale => {
    localStorage.setItem("bluemind-language", locale);
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  }, locale);
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: titles.map((title, i) => ({ id: i ? String(i).repeat(24) : id, title })) } }));
  await page.route("**/api/ai/conversations/*", route => route.fulfill({ json: { conversation: { id, title: titles[0], messages: [
    { role: "user", content: titles[0] },
    { role: "assistant", content: `## BlueMind AI\n\n${("Website planning: **Business Website**, 15,000 SEK.\n\n- Review the requirements.\n- [Pricing](/quote)\n\n").repeat(12)}` },
  ] } } }));
  await page.goto(`/ask-ai${existing ? `?conversation=${id}` : ""}`);
  await expect(root(page)).toHaveAttribute("data-ui-ready", "true");
  await expect(root(page)).toHaveAttribute("data-welcome", String(!existing));
}

for (const locale of ["en", "sv", "ar"] as const) for (const width of [307, 375, 390, 430, 768, 1363]) {
  test(`connected welcome and balanced suggestions ${locale} ${width}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page, locale);
    const heading = page.getByRole("heading", { name: "BlueMind AI", exact: true });
    const description = page.locator('[class*="empty"] > p').first();
    const chips = page.locator('[class*="suggestions"] button:visible');
    const form = page.locator("form");
    await expect(chips).toHaveCount(3);
    for (const height of [900, 600, 370]) {
      await page.setViewportSize({ width, height });
      await page.mouse.move(0, 0);
      await expect(heading).toBeVisible();
      await expect.poll(async () => {
        const [copy, first] = await Promise.all([description.boundingBox(), chips.first().boundingBox()]);
        return first!.y - (copy!.y + copy!.height);
      }).toBeLessThan(42);
      if (width >= 768) await expect.poll(async () => {
        return page.locator('[class*="composerArea"]').evaluate(el => {
          const suggestions = [...el.querySelectorAll('[class*="suggestions"] button')];
          return el.querySelector("form")!.getBoundingClientRect().top - Math.max(...suggestions.map(button => button.getBoundingClientRect().bottom));
        });
      }).toBeGreaterThanOrEqual(10);
      const boxes = await chips.evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, bottom: r.bottom }; }));
      expect(Math.abs(boxes[0].width - boxes[2].width)).toBeLessThan(1);
      if (width < 1024) {
        expect(boxes[1].y).toBeGreaterThan(boxes[0].bottom);
        expect(boxes[2].y).toBeGreaterThan(boxes[1].bottom);
      } else expect(await chips.evaluateAll(els => Math.max(...els.map(el => (el as HTMLElement).offsetTop)) - Math.min(...els.map(el => (el as HTMLElement).offsetTop)))).toBe(0);
      const f = await form.boundingBox();
      if (width >= 768) {
        expect(f!.y - Math.max(...boxes.map(box => box.bottom))).toBeGreaterThanOrEqual(10);
        expect(f!.y - Math.max(...boxes.map(box => box.bottom))).toBeLessThan(30);
      } else {
        expect(Math.abs(height - f!.y - f!.height - 8)).toBeLessThan(2);
        expect((await page.locator('[class*="topbar"]').boundingBox())!.y).toBe(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await chips.first().click();
      await expect(page.locator("textarea")).not.toHaveValue("");
      await page.locator("textarea").fill("");
    }
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: testInfo.outputPath(`welcome-${locale}-${width}.png`) });
  });
}

for (const locale of ["en", "sv", "ar"] as const) for (const width of [390, 768, 1363]) {
  test(`menu order, titles, draft return and persistent identity ${locale} ${width}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page, locale, true);
    await expect(page.locator("article").last()).toBeVisible();
    const drawer = page.locator("#ai-chat-history");
    const sidebar = page.locator("#ai-chat-sidebar");
    const menu = width < 768 ? drawer : sidebar;
    if (width < 768) {
      const brand = page.locator('[class*="mobileBrand"]');
      await expect(brand).toBeVisible();
      const before = await brand.boundingBox();
      await page.locator('[class*="messageScroll"]').evaluate(el => { el.scrollTop = 0; });
      expect((await brand.boundingBox())!.y).toBe(before!.y);
      expect((await page.locator('[class*="messageScroll"]').boundingBox())!.y).toBeGreaterThan(before!.y + before!.height);
      await page.screenshot({ path: testInfo.outputPath(`conversation-${locale}-${width}.png`) });
      await page.getByRole("button", { name: chatCopy[locale].openSidebar, exact: true }).click();
    }
    const links = menu.locator('[class*="exploreNav"] a');
    await expect(links).toHaveCount(10);
    expect(await links.evaluateAll(els => els.map(el => el.getAttribute("href")))).toEqual(paths);
    await expect(links.nth(4)).toHaveText(conceptNames[locale]);
    // Mobile navigation no longer presents history; the data remains in the desktop view.
    const conversations = sidebar.locator('[class*="historyItem"]');
    await expect(conversations).toHaveCount(3);
    await expect(conversations.first()).toHaveAttribute("aria-current", "page");
    if (width < 768) await expect(menu.locator('[class*="historyItem"]')).toHaveCount(0);
    for (let i = 0; width >= 768 && i < 3; i++) {
      const title = conversations.nth(i).locator("span");
      await expect(title).toHaveCSS("direction", i === 0 ? "rtl" : "ltr");
      const height = (await title.boundingBox())!.height;
      expect(height).toBeGreaterThan(21);
      expect(height).toBeLessThanOrEqual(43);
    }
    const gap = width < 768 ? 0 : await menu.evaluate(el => {
      const history = el.querySelector('[class*="historySections"] nav')!.getBoundingClientRect();
      const links = el.querySelector('[class*="exploreNav"]')!.getBoundingClientRect();
      return links.top - history.bottom;
    });
    expect(gap).toBeLessThanOrEqual(24);
    expect(await menu.locator('[class*="historySections"]').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`menu-${locale}-${width}.png`) });
    await links.nth(4).click();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page.locator("#work-title")).toHaveText(conceptNames[locale]);
    await page.goBack();
    await expect(page.locator("article").last()).toBeVisible();
    const draft = `${locale}: BlueMind AI 15,000 SEK - draft not sent`;
    await page.locator("textarea").fill(draft);
    if (width < 768) await page.getByRole("button", { name: chatCopy[locale].openSidebar, exact: true }).click();
    await menu.locator('a[href="/quote"]').click();
    await expect(page).toHaveURL(/\/quote$/);
    await page.goBack();
    await expect(page.locator("textarea")).toHaveValue(draft);
    await expect(page.locator("article").last()).toBeVisible();
    if (width >= 768) {
      await sidebar.getByRole("button", { name: chatCopy[locale].collapseSidebar, exact: true }).click();
      await page.reload();
      await expect(root(page)).toHaveAttribute("data-collapsed", "true");
      await expect(page.locator("textarea")).toHaveValue(draft);
      expect(await sidebar.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`collapsed-${locale}-${width}.png`) });
    }
  });
}
