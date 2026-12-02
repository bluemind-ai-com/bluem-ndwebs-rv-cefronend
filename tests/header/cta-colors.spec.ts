import { expect, test, type Locator } from "@playwright/test";

const white = "rgb(255, 255, 255)";
const navy = "rgb(42, 70, 110)";
const assistantLabels = { en: "Ask BlueMind AI", ar: "اسأل BlueMind AI", sv: "Fråga BlueMind AI" };
const serviceDescriptions = {
  en: "We build websites that help you showcase your services, sell products, or take bookings online.",
  ar: "نصمّم ونطوّر مواقع تساعدك على عرض خدماتك، أو بيع منتجاتك، أو استقبال الحجوزات عبر الإنترنت.",
  sv: "Vi bygger webbplatser där du kan visa dina tjänster, sälja produkter eller ta emot bokningar online.",
};

async function checkColor(button: Locator, color: string) {
  await expect(button).toHaveCSS("color", color);
  for (const label of await button.locator("span").all()) {
    await expect(label).toHaveCSS("color", color);
  }
  const background = await button.evaluate(element => getComputedStyle(element).backgroundColor);
  const rgb = background.match(/\d+/g)!.slice(0, 3).map(Number);
  if (color === white) expect(Math.max(...rgb)).toBeLessThan(110);
  else expect(Math.min(...rgb)).toBeGreaterThan(220);
}

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [390, 1363]) {
    test(`CTA text, refresh, interaction and destinations: ${locale} ${width}px`, async ({ page }, info) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(lang => localStorage.setItem("bluemind-language", lang), locale);
      for (const path of ["/", "/services"]) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        const reject = page.getByRole("button", { name: /^(Reject all|Avvisa alla|رفض الكل)$/ });
        if (await reject.isVisible()) await reject.click();
        const actions = path === "/" ? [
          { selector: '[data-hero] a[href="/quote"]', color: white, destination: "/quote" },
          { selector: '[data-hero] a[href="/ask-ai"]', color: navy, destination: "/ask-ai" },
          { selector: '[data-what-we-do] a[href="/quote"]', color: white, destination: "/quote" },
        ] : [{ selector: '#services-reveal-root a[href="/ask-ai"]', color: white, destination: "/ask-ai" }];

        // Check before pointer interaction, both on entry and after a refresh.
        for (const action of actions) await checkColor(page.locator(action.selector), action.color);
        await page.reload({ waitUntil: "domcontentloaded" });
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        if (path === "/services") {
          await expect(page.locator(actions[0].selector)).toHaveText(assistantLabels[locale]);
          const description = page.locator('[data-services-description] p');
          await expect(description).toHaveCount(1);
          await expect(description).toHaveText(serviceDescriptions[locale]);
          await expect(description).toHaveCSS("direction", locale === "ar" ? "rtl" : "ltr");
          await expect(description).toHaveCSS("text-align", "center");
          expect(await description.evaluate(element => element.scrollHeight <= element.clientHeight && element.scrollWidth <= element.clientWidth)).toBe(true);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        }
        for (const action of actions) {
          const button = page.locator(action.selector);
          await checkColor(button, action.color);
          await button.scrollIntoViewIfNeeded();
          await button.hover();
          await checkColor(button, action.color);
          await button.focus();
          await checkColor(button, action.color);
          // Focusing after history restoration can scroll the action under the pointer.
          await button.hover();
          await page.mouse.down();
          await expect(button).toHaveJSProperty("tagName", "A");
          expect(await button.evaluate(element => element.matches(":active"))).toBe(true);
          await checkColor(button, action.color);
          // Release away from the action, then test its actual navigation.
          await page.mouse.move(0, 0);
          await page.mouse.up();
          await button.click();
          await expect(page).toHaveURL(new RegExp(`${action.destination}$`));
          await expect(page.locator("html")).toHaveAttribute("lang", locale);
          await page.goBack({ waitUntil: "domcontentloaded" });
        }
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await page.waitForTimeout(1400);
        await page.screenshot({ path: info.outputPath(path === "/" ? "home-buttons.png" : "services-button.png") });
      }
    });
  }
}

test("dark buttons have white text in server-rendered HTML before hydration", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${baseURL}/`);
  await checkColor(page.locator('[data-hero] a[href="/quote"]'), white);
  await checkColor(page.locator('[data-what-we-do] a[href="/quote"]'), white);
  await checkColor(page.locator('[data-hero] a[href="/ask-ai"]'), navy);
  await page.goto(`${baseURL}/services`);
  await checkColor(page.locator('#services-reveal-root a[href="/ask-ai"]'), white);
  await context.close();
});

test("touch-only mobile keeps both button tones and tap destinations", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 307, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  for (const [path, selector, color, destination] of [
    ["/", '[data-hero] a[href="/quote"]', white, "/quote"],
    ["/", '[data-hero] a[href="/ask-ai"]', navy, "/ask-ai"],
    ["/", '[data-what-we-do] a[href="/quote"]', white, "/quote"],
    ["/services", '#services-reveal-root a[href="/ask-ai"]', white, "/ask-ai"],
  ]) {
    await page.goto(`${baseURL}${path}`);
    const reject = page.getByRole("button", { name: "Reject all", exact: true });
    if (await reject.isVisible()) await reject.tap();
    const button = page.locator(selector);
    await checkColor(button, color);
    await button.tap();
    await expect(page).toHaveURL(new RegExp(`${destination}$`));
  }
  await context.close();
});
