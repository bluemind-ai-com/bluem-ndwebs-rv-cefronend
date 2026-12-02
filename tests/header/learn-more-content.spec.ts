import { expect, test } from "@playwright/test";
import { learnMoreCopy } from "../../app/about-bluemind-ai/copy";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: "2026-12-02" }));
    const entries: { target: string; start: number | null; duration: number | string; first: unknown }[] = [];
    Object.assign(window, { learnAiEntries: entries });
    document.addEventListener("animationstart", event => {
      const target = event.target as HTMLElement;
      const intro = event.animationName === "learn-ai-first-screen-entry";
      if (!intro && !(target.closest(".learn-ai-page") && event.animationName.includes("home-scroll-entry"))) return;
      const animation = target.getAnimations().find(item => (item as CSSAnimation).animationName === event.animationName);
      const effect = animation?.effect as KeyframeEffect;
      entries.push({ target: intro ? (target.hasAttribute("data-learn-ai-entry") ? "intro" : "header") : target.dataset.homeRevealGroup!, start: animation?.startTime as number | null, duration: Number(effect.getTiming().duration), first: effect.getKeyframes()[0] });
    });
  });
});

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [390, 768, 1363]) {
    test(`localized open sections and once-only motion: ${locale} ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(value => localStorage.setItem("bluemind-language", value), locale);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/about-bluemind-ai");
      const text = learnMoreCopy[locale];
      const article = page.getByRole("article");
      await expect(article).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(article.getByRole("link", { name: text.back })).toHaveAttribute("href", "/");
      await expect(article.locator("section")).toHaveCount(2);
      await expect(article.locator("details, summary, [aria-expanded]")).toHaveCount(0);
      await expect(article.locator("[data-page-reveal-group], [data-reveal-state]")).toHaveCount(0);
      await expect(page.locator('[data-route="/about-bluemind-ai"]')).not.toHaveAttribute("data-route-transition");
      for (const section of text.sections) {
        await expect(article.getByRole("heading", { name: section.title, exact: true })).toBeVisible();
        for (const paragraph of section.paragraphs) await expect(article.getByText(paragraph, { exact: true })).toHaveCount(1);
      }
      for (const group of await article.locator("[data-home-reveal-group]").all()) {
        // The shared reveal starts above the viewport's bottom 8%, not at its edge.
        await group.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
        await expect(group).toHaveCSS("opacity", "1");
        await expect.poll(() => group.evaluate(el => el.getAnimations().length)).toBe(0);
        await expect(group).toHaveCSS("translate", "none");
        await expect(group).toHaveCSS("transform", "none");
        await expect(group).toHaveCSS("direction", locale === "ar" ? "rtl" : "ltr");
        expect(await group.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
      await expect(article.locator('a[href^="mailto:"]')).toHaveAttribute("href", "mailto:contact@bluemindwebservice.com");
      await expect(article.locator('a[href="/care"]')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const entries = await page.evaluate(() => (window as unknown as { learnAiEntries: { target: string; start: number; duration: number; first: { opacity: string; transform: string } }[] }).learnAiEntries);
      const intros = entries.filter(entry => ["header", "intro"].includes(entry.target));
      expect(intros).toHaveLength(2);
      expect(Math.abs(intros[0].start - intros[1].start)).toBeLessThan(20);
      for (const intro of intros) {
        expect(intro.duration).toBe(1150);
        expect(intro.first).toMatchObject({ opacity: "0.25", transform: "translateY(12px)" });
      }
      const scrolls = entries.filter(entry => entry.target.startsWith("learn-ai-"));
      expect(scrolls).toHaveLength(12);
      expect(new Set(scrolls.map(entry => entry.target)).size).toBe(12);
      for (const entry of scrolls) expect(entry.duration).toBe(1000);
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.screenshot({ path: testInfo.outputPath(`${locale}-${width}.png`), fullPage: true });
      await article.locator("[data-home-reveal-group]").last().scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => (window as unknown as { learnAiEntries: unknown[] }).learnAiEntries.length)).toBe(entries.length);
      await article.getByRole("link", { name: text.back }).click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      expect(errors).toEqual([]);
    });
  }
}

test("reduced motion shows all content without waiting for scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about-bluemind-ai");
  for (const element of await page.locator('[data-learn-ai-entry], [data-home-entry="header"], .learn-ai-page [data-home-reveal]').all()) {
    await expect(element).toHaveCSS("animation-name", "none");
    await expect(element).toHaveCSS("opacity", "1");
    await expect(element).toHaveCSS("translate", "none");
  }
});

test("refresh and menu navigation use a single entry animation", async ({ page }) => {
  await page.setViewportSize({ width: 1363, height: 900 });
  await page.goto("/about-bluemind-ai");
  for (const mode of ["refresh", "menu"]) {
    if (mode === "refresh") await page.reload();
    else {
      await page.goto("/services");
      await page.locator('button[aria-controls="header-navigation"]').hover();
      await page.locator('#header-navigation a[href="/about-bluemind-ai"]').click();
    }
    await expect(page.getByRole("heading", { level: 1, name: "BlueMind AI" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as unknown as { learnAiEntries: { target: string }[] }).learnAiEntries.filter(entry => ["header", "intro"].includes(entry.target)).length)).toBe(2);
    await expect(page.locator('[data-learn-ai-entry]')).toHaveCSS("transform", "none");
    await expect(page.locator('[data-route="/about-bluemind-ai"]')).not.toHaveAttribute("data-route-transition");
  }
});

test("all copy remains available without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/about-bluemind-ai");
  for (const text of learnMoreCopy.en.sections.flatMap(section => section.paragraphs)) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Back to homepage" })).toHaveAttribute("href", "/");
  await context.close();
});

test("copy does not publish unverified operational guarantees", () => {
  const en = JSON.stringify(learnMoreCopy.en);
  expect(en).toContain("Conversations may be retained");
  expect(en).toContain("Payment and invoice issuance through the assistant are not currently available");
  expect(en).toContain("Sending a confirmed request to our team from inside the chat is not currently available");
  expect(en).not.toMatch(/we (do not|never) (store|retain)|no permanent chat|Swish|Klarna|automatically deleted/i);
  for (const copy of Object.values(learnMoreCopy)) {
    expect(copy.sections.map(section => section.id)).toEqual(["help", "information"]);
    expect(copy.sections.map(section => section.paragraphs.length)).toEqual([4, 3]);
    expect(JSON.stringify(copy)).not.toMatch(/database|storage cost|MongoDB|Stripe/i);
  }
});
