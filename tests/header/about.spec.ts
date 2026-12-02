import { expect, test, type Page } from "@playwright/test";
import { aboutCopy } from "../../app/about/about-copy";

type Entry = { target: string; start: number; duration: number; frames: Array<{ opacity: string; transform: string }> };
const entries = (page: Page) => page.evaluate(() => (window as unknown as { aboutEntries: Entry[] }).aboutEntries);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const records: unknown[] = [];
    Object.assign(window, { aboutEntries: records });
    document.addEventListener("animationstart", event => {
      if (event.animationName !== "about-first-screen-entry") return;
      const element = event.target as HTMLElement;
      const animation = element.getAnimations().find(item => (item as CSSAnimation).animationName === event.animationName);
      const effect = animation?.effect as KeyframeEffect;
      records.push({ target: element.hasAttribute("data-about-entry") ? "intro" : "header", start: animation?.startTime,
        duration: effect.getTiming().duration, frames: effect.getKeyframes() });
    });
  });
});

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [307, 390, 768, 1363]) {
    test(`About copy, layout and localized workflow link: ${locale} ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(locale => localStorage.setItem("bluemind-language", locale), locale);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/about");
      const about = page.locator(".about-page");
      const text = aboutCopy[locale];
      await expect(about.locator("h1")).toHaveText(text.title);
      await expect(about.locator("header p")).toHaveText(text.intro);
      await expect(about).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(about.locator("[data-page-reveal-group], [data-reveal-state]")).toHaveCount(0);
      await expect(page.locator('[data-route="/about"]')).not.toHaveAttribute("data-route-transition");
      for (const section of text.sections) {
        const node = about.locator(`#${section.id}`);
        await node.scrollIntoViewIfNeeded();
        await expect(node.locator("h2")).toHaveText(section.title);
        await expect(node.locator("p")).toHaveText(section.description);
        await expect(node).toHaveCSS("opacity", "1");
        await expect.poll(() => node.evaluate(el => el.getAnimations().length)).toBe(0);
        expect(await node.locator("p").evaluate(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
      const geometry = await about.evaluate(root => {
        const rect = (selector: string) => root.querySelector(selector)!.getBoundingClientRect();
        const title = rect("h1"), intro = rect("header p"), first = rect("#why-choose-us"), second = rect("#what-makes-us-different");
        const link = rect('a[href="/how-we-work"]');
        return { titleGap: intro.top - title.bottom, introGap: Math.min(first.top, second.top) - intro.bottom,
          sectionGap: second.top - first.bottom, aligned: first.top === second.top, linkGap: link.top - Math.max(first.bottom, second.bottom),
          footerGap: root.getBoundingClientRect().bottom - link.bottom };
      });
      expect(geometry.titleGap).toBeCloseTo(18, 0);
      expect(geometry.introGap).toBeCloseTo(44, 0);
      expect(geometry.linkGap).toBeCloseTo(30, 0);
      expect(geometry.footerGap).toBeCloseTo(width < 768 ? 44 : 64, 0);
      if (width >= 768) expect(geometry.aligned).toBe(true);
      else expect(geometry.sectionGap).toBeCloseTo(30, 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.screenshot({ path: testInfo.outputPath(`about-${locale}-${width}.png`), fullPage: true });
      const link = about.getByRole("link", { name: text.link, exact: true });
      await link.click();
      await expect(page).toHaveURL(/\/how-we-work$/);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      expect(await page.evaluate(() => localStorage.getItem("bluemind-language"))).toBe(locale);
      const headings = { en: "How We Work", ar: "آلية العمل", sv: "Så arbetar vi" };
      await expect(page.locator("h1")).toHaveText(headings[locale]);
      expect(errors).toEqual([]);
    });
  }
}

for (const locale of ["en", "ar", "sv"] as const) {
for (const width of [390, 768, 1363]) {
test(`entry is synchronized on direct load, refresh and menu navigation: ${locale} ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(locale => localStorage.setItem("bluemind-language", locale), locale);
  for (const mode of ["direct", "refresh", "menu"]) {
    if (mode === "direct") await page.goto("/about");
    if (mode === "refresh") await page.reload();
    if (mode === "menu") {
      await page.goto("/");
      const reject = page.getByRole("button", { name: "Reject all", exact: true });
      if (await reject.isVisible()) await reject.click();
      await page.locator('button[aria-controls="header-navigation"]').hover();
      await page.locator('#header-navigation a[href="/about"]').click();
      await expect(page).toHaveURL(/\/about$/);
    }
    await expect.poll(() => entries(page).then(items => items.length)).toBe(2);
    const samples = await entries(page);
    expect(samples.map(item => item.target).sort()).toEqual(["header", "intro"]);
    expect(Math.abs(samples[0].start - samples[1].start)).toBeLessThan(20);
    for (const sample of samples) {
      expect(sample.duration).toBe(1150);
      expect(sample.frames[0]).toMatchObject({ opacity: "0.25", transform: "translateY(12px)" });
      expect(sample.frames[1]).toMatchObject({ opacity: "1", transform: "translateY(0px)" });
    }
    await expect.poll(() => page.locator("[data-about-entry]").evaluate(el => el.getAnimations().length)).toBe(0);
    await page.locator('button[aria-controls="header-navigation"]').hover();
    await page.keyboard.press("Escape");
    await page.evaluate(() => scrollTo({ top: 700, behavior: "instant" }));
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    expect((await entries(page)).length).toBe(2);
  }
});
}
}

test("mobile sections reveal individually once; reduced motion is immediate", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
  await page.goto("/about");
  const second = page.locator("#what-makes-us-different");
  await expect(second).toHaveAttribute("data-home-reveal-state", "pending");
  await second.scrollIntoViewIfNeeded();
  await expect(second).toHaveAttribute("data-home-reveal-state", "visible");
  await expect.poll(() => second.evaluate(el => el.getAnimations().length)).toBe(0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await second.scrollIntoViewIfNeeded();
  expect(await second.evaluate(el => el.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("[data-about-entry]")).toHaveCSS("animation-name", "none");
  await expect(page.locator('[data-home-entry="header"]')).toHaveCSS("animation-name", "none");
  for (const section of await page.locator(".about-page section").all()) {
    await expect(section).toHaveCSS("opacity", "1");
    await expect(section).toHaveAttribute("data-home-reveal-state", "shown");
  }
});
