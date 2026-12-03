import { expect, test } from "@playwright/test";
import { chatCopy } from "../../app/ask-ai/chat-copy";

const paths = ["/", "/quote", "/care", "/services", "/templates", "/how-we-work", "/about", "/contact", "/faq", "/security"];

for (const locale of ["en", "sv", "ar"] as const) for (const width of [360, 390, 430]) {
  test(`single mobile menu surface and reachable actions ${locale} ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(locale => {
      localStorage.setItem("bluemind-language", locale);
      localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
    }, locale);
    await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [{ id: "aaaaaaaaaaaaaaaaaaaaaaaa", title: "Retained project" }] } }));
    await page.goto("/ask-ai");
    const root = page.locator('[data-public-chat="true"]');
    const menu = page.locator("#ai-chat-history");
    const trigger = page.getByRole("button", { name: chatCopy[locale].openSidebar, exact: true });
    const input = page.locator("textarea");
    await expect(root).toHaveAttribute("data-ui-ready", "true");
    await expect(trigger).toHaveCSS("width", "48px");
    await expect(trigger).toHaveCSS("height", "48px");
    await expect(trigger).toHaveCSS("border-radius", "999px");
    await expect(trigger).toHaveCSS("background-color", "rgba(255, 255, 255, 0.4)");
    await expect(trigger).toHaveCSS("color", "rgb(20, 45, 78)");
    await expect(trigger.locator("svg path")).toHaveCount(2);
    await expect(trigger.locator("svg")).toHaveAttribute("stroke-width", "2");
    await expect(trigger.locator("svg")).toHaveAttribute("stroke-linecap", "round");
    expect((await trigger.boundingBox())!.x).toBeLessThan(24);
    const strokes = await trigger.locator("svg path").evaluateAll(els => els.filter(el => getComputedStyle(el).display !== "none").map(el => {
      const box = el.getBoundingClientRect();
      return { x: box.x, width: box.width };
    }));
    expect(strokes).toHaveLength(2);
    expect(strokes[0].x).toBeCloseTo(strokes[1].x, 0);
    expect(strokes[0].width).toBeCloseTo(20, 0);
    expect(strokes[1].width).toBeCloseTo(13, 0);
    await input.fill(`${locale}: preserved draft`);
    await trigger.click();
    await expect(root).toHaveAttribute("data-mobile-menu", "open");
    await expect(menu.locator('[class*="historyItem"]')).toHaveCount(0);
    await expect(menu.locator('[class*="historyLabel"]')).toHaveCount(0);
    await expect(page.locator('#ai-chat-sidebar [class*="historyItem"]')).toHaveCount(1);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#f7f8fa");
    await expect(page.locator("html")).toHaveCSS("background-color", "rgb(247, 248, 250)");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(247, 248, 250)");
    await expect(menu.locator('[class*="drawerInner"]')).toHaveCSS("background-color", "rgb(247, 248, 250)");
    await expect(menu).toHaveCSS("background-color", "rgb(247, 248, 250)");
    const links = menu.locator("a");
    expect(await links.evaluateAll(els => els.map(el => el.getAttribute("href")))).toEqual(paths);
    for (const selector of ['[class*="historySections"]', '[class*="exploreNav"]']) {
      const container = menu.locator(selector);
      await expect(container).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(container).toHaveCSS("border-top-width", "0px");
      await expect(container).toHaveCSS("box-shadow", "none");
    }
    const geometry = await links.evaluateAll(els => els.map(el => {
      const icon = el.querySelector("svg")!.getBoundingClientRect();
      const text = el.querySelector("span")!.getBoundingClientRect();
      return { icon: icon.left, text: getComputedStyle(el).direction === "rtl" ? text.right : text.left, height: el.getBoundingClientRect().height };
    }));
    for (const box of geometry) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.icon).toBeCloseTo(geometry[0].icon, 0);
      expect(box.text).toBeCloseTo(geometry[0].text, 0);
    }
    const close = menu.getByRole("button", { name: chatCopy[locale].closeSidebar, exact: true });
    await page.mouse.move(width - 1, 200);
    for (const property of ["width", "height", "border-radius", "background-color", "border-top-color", "border-top-width", "box-shadow", "backdrop-filter", "color"]) {
      const expected = await page.locator('[class*="topbar"] button').evaluate((el, property) => getComputedStyle(el).getPropertyValue(property), property);
      await expect(close).toHaveCSS(property, expected);
    }
    await expect(close.locator("svg")).toHaveAttribute("width", "24");
    await expect(close.locator("svg")).toHaveAttribute("stroke-width", "2");
    const newChat = menu.getByRole("button", { name: chatCopy[locale].newChat, exact: true });
    await expect(newChat).toBeInViewport();
    expect((await newChat.boundingBox())!.width).toBeLessThan((await menu.boundingBox())!.width - 40);
    const newBox = (await newChat.boundingBox())!;
    const securityBox = (await links.last().boundingBox())!;
    const menuBox = (await menu.boundingBox())!;
    expect(newBox.y - securityBox.y - securityBox.height).toBeGreaterThanOrEqual(12);
    expect(newBox.y - securityBox.y - securityBox.height).toBeLessThanOrEqual(20);
    expect(menuBox.x + menuBox.width - newBox.x - newBox.width).toBeCloseTo(24, 0);
    expect(newBox.height).toBeGreaterThanOrEqual(44);
    await expect(newChat).toHaveCSS("background-color", "rgba(20, 45, 78, 0.9)");
    await expect(newChat.locator("span")).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(menu.locator('[class*="drawerInner"] > button')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`menu-${locale}-${width}.png`) });
    await close.click();
    await expect(root).toHaveAttribute("data-mobile-menu", "closed");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#d9ecfb");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(217, 236, 251)");
    await expect(input).toHaveValue(`${locale}: preserved draft`);
    // Emulate available viewport contraction, not a physical phone keyboard.
    await page.evaluate(() => {
      Object.defineProperty(visualViewport!, "height", { configurable: true, value: 360 });
      visualViewport!.dispatchEvent(new Event("resize"));
    });
    await trigger.click();
    await expect(root).toHaveAttribute("data-mobile-menu", "open");
    await newChat.scrollIntoViewIfNeeded();
    await expect(newChat).toBeInViewport();
    await expect(links.last()).toBeInViewport();
    expect(await menu.locator('[class*="historySections"]').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(root).toHaveAttribute("data-mobile-menu", "closed");
    await expect(input).toHaveValue(`${locale}: preserved draft`);
    await input.fill("");
    await trigger.click();
    await newChat.click();
    await expect(root).toHaveAttribute("data-mobile-menu", "closed");
    await expect(root).toHaveAttribute("data-welcome", "true");
    await expect(page.locator('#ai-chat-sidebar [class*="historyItem"]')).toHaveCount(1);
    await page.reload();
    await expect(root).toHaveAttribute("data-mobile-menu", "closed");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#d9ecfb");
  });
}
