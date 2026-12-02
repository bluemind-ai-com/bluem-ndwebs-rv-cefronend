import { expect, test, type Page } from "@playwright/test";

type Entry = { target: string; start: number; duration: number; delay: number; frames: Array<{ opacity: string; transform: string; translate: string }> };
const records = (page: Page) => page.evaluate(() => (window as unknown as { serviceEntries: Entry[] }).serviceEntries);
const groupIds = [...Array.from({ length: 6 }, (_, index) => `services-section-${index + 1}`), "services-cta"];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const records: unknown[] = [];
    Object.assign(window, { serviceEntries: records });
    document.addEventListener("animationstart", event => {
      const target = event.target as HTMLElement;
      const intro = event.animationName === "services-first-screen-entry";
      if (!intro && !(target.closest(".services-page") && event.animationName.includes("home-scroll-entry"))) return;
      const animation = target.getAnimations().find(item => (item as CSSAnimation).animationName === event.animationName);
      const effect = animation?.effect as KeyframeEffect;
      records.push({ target: intro ? (target.hasAttribute("data-services-entry") ? "intro" : "header") : target.dataset.homeRevealGroup,
        start: animation?.startTime, duration: effect.getTiming().duration, delay: effect.getTiming().delay, frames: effect.getKeyframes() });
    });
  });
});

async function dismissCookies(page: Page) {
  const reject = page.getByRole("button", { name: /^(Reject all|Avvisa alla|رفض الكل)$/ });
  if (await reject.isVisible()) await reject.click();
}

for (const [locale, width] of [["en", 307], ["ar", 390], ["en", 768], ["sv", 1363]] as const) {
  test(`services reveal from physical left once: ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(lang => localStorage.setItem("bluemind-language", lang), locale);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/services");
    const root = page.locator(".services-page");
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(root.locator("[data-page-reveal-group], [data-reveal-state]")).toHaveCount(0);
    await expect(page.locator('[data-route="/services"]')).not.toHaveAttribute("data-route-transition");
    await dismissCookies(page);
    const groups = root.locator("[data-home-reveal-group]");
    await expect(groups).toHaveCount(7);
    for (const group of await groups.all()) {
      await group.scrollIntoViewIfNeeded();
      await expect(group).toHaveCSS("opacity", "1");
      await expect.poll(() => group.evaluate(el => el.getAnimations().length)).toBe(0);
      await expect(group).toHaveCSS("translate", "none");
      await expect(group).toHaveCSS("transform", "none");
      await expect(group.locator("h2")).toHaveCSS("direction", locale === "ar" ? "rtl" : "ltr");
      expect(await group.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    const motions = (await records(page)).filter(item => item.target.startsWith("services-"));
    expect(motions.map(item => item.target).sort()).toEqual([...groupIds].sort());
    for (const motion of motions) {
      expect(motion.duration).toBe(1000);
      expect(motion.delay).toBe(0);
      expect(motion.frames[0].translate).toBe(`${width < 768 ? -20 : -48}px`);
    }
    await groups.first().scrollIntoViewIfNeeded();
    await groups.last().scrollIntoViewIfNeeded();
    expect((await records(page)).filter(item => item.target.startsWith("services-")).length).toBe(7);
    const button = root.locator('a[href="/ask-ai"]');
    await expect(button).toHaveCSS("color", "rgb(255, 255, 255)");
    await button.click();
    await expect(page).toHaveURL(/\/ask-ai$/);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    expect(errors).toEqual([]);
  });
}

for (const width of [390, 768, 1363]) {
  test(`Services header and whole intro enter together on direct visit, refresh and menu: ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
    for (const mode of ["direct", "refresh", "menu"]) {
      if (mode === "direct") await page.goto("/services");
      if (mode === "refresh") await page.reload();
      if (mode === "menu") {
        await page.goto("/how-we-work");
        await dismissCookies(page);
        await page.locator('button[aria-controls="header-navigation"]').hover();
        await page.locator('#header-navigation a[href="/services"]').click();
        await expect(page).toHaveURL(/\/services$/);
      }
      const intros = () => records(page).then(items => items.filter(item => ["header", "intro"].includes(item.target)));
      await expect.poll(() => intros().then(items => items.length)).toBe(2);
      const entries = await intros();
      expect(Math.abs(entries[0].start - entries[1].start)).toBeLessThan(20);
      for (const entry of entries) {
        expect(entry.duration).toBe(1150);
        expect(entry.delay).toBe(0);
        expect(entry.frames[0]).toMatchObject({ opacity: "0.25", transform: "translateY(12px)" });
      }
      const intro = page.locator("[data-services-entry]");
      await expect(intro.locator("h1")).toHaveText("Services");
      await expect(intro.locator("p")).toHaveCount(1);
      await expect(intro.locator('a[href="/ask-ai"]')).toHaveCSS("color", "rgb(255, 255, 255)");
      await expect.poll(() => intro.evaluate(el => el.getAnimations().length)).toBe(0);
      expect(await intro.locator("*").evaluateAll(nodes => nodes.flatMap(node => node.getAnimations()).length)).toBe(0);
      await expect(page.locator('[data-home-reveal-group="services-section-1"]')).toHaveCSS("opacity", "1");
      await page.locator('button[aria-controls="header-navigation"]').hover();
      await page.keyboard.press("Escape");
      await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      expect((await intros()).length).toBe(2);
    }
  });
}

test("Services reduced motion is immediate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/services");
  for (const element of await page.locator('[data-services-entry], [data-home-entry="header"], .services-page [data-home-reveal]').all()) {
    await expect(element).toHaveCSS("animation-name", "none");
    await expect(element).toHaveCSS("opacity", "1");
    await expect(element).toHaveCSS("transform", "none");
    await expect(element).toHaveCSS("translate", "none");
  }
  expect(await records(page)).toEqual([]);
});

test("rapid scrolling never replays or leaves Services content hidden", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/services");
  const groups = page.locator(".services-page [data-home-reveal-group]");
  for (const index of [6, 0, 3, 5, 1, 4, 2, 6, 0]) {
    await groups.nth(index).scrollIntoViewIfNeeded();
    await expect(groups.nth(index)).not.toHaveAttribute("data-home-reveal-state", "pending");
  }
  const motions = (await records(page)).filter(item => item.target.startsWith("services-"));
  expect(new Set(motions.map(item => item.target)).size).toBe(motions.length);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
