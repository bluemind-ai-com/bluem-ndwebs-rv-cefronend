import { expect, test, type Page } from "@playwright/test";

type Entry = { target: string; duration: number; delay: number; frames: Array<{ opacity: string; transform: string; translate: string }> };
const records = (page: Page) => page.evaluate(() => (window as unknown as { securityEntries: Entry[] }).securityEntries);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const records: unknown[] = [];
    Object.assign(window, { securityEntries: records });
    document.addEventListener("animationstart", event => {
      const target = event.target as HTMLElement;
      if (!target.closest("[data-security-page]")) return;
      const intro = event.animationName.includes("security-first-screen-entry");
      if (!intro && !event.animationName.includes("home-scroll-entry")) return;
      const animation = target.getAnimations().find(item => (item as CSSAnimation).animationName === event.animationName);
      const effect = animation?.effect as KeyframeEffect;
      records.push({ target: intro ? "intro" : target.dataset.homeRevealGroup,
        duration: effect.getTiming().duration, delay: effect.getTiming().delay, frames: effect.getKeyframes() });
    });
  });
});

async function dismissCookies(page: Page) {
  const reject = page.getByRole("button", { name: /^(Reject all|Avvisa alla|رفض الكل)$/ });
  if (await reject.isVisible()) await reject.click();
}

for (const [locale, width] of [["en", 307], ["ar", 390], ["en", 768], ["sv", 1363], ["ar", 1363]] as const) {
  test(`Security scroll direction, timing and one entrance: ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(lang => localStorage.setItem("bluemind-language", lang), locale);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/security");
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    const root = page.locator("[data-security-page]");
    await expect(root.locator("[data-page-reveal-group], [data-reveal-state]")).toHaveCount(0);
    await expect(page.locator('[data-route="/security"]')).not.toHaveAttribute("data-route-transition");
    await dismissCookies(page);
    const groups = root.locator("[data-home-reveal-group]");
    await expect(groups).toHaveCount(8);
    await expect(groups.last()).toHaveAttribute("data-home-reveal-state", "pending");
    for (const group of await groups.all()) {
      await group.scrollIntoViewIfNeeded();
      await expect(group).toHaveCSS("opacity", "1");
      await expect.poll(() => group.evaluate(el => el.getAnimations().length)).toBe(0);
      await expect(group).toHaveCSS("translate", "none");
      await expect(group).toHaveCSS("transform", "none");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    const motions = (await records(page)).filter(item => item.target !== "intro");
    expect(motions).toHaveLength(8);
    expect(new Set(motions.map(item => item.target)).size).toBe(8);
    for (const motion of motions) {
      expect(motion.duration).toBe(1000);
      expect(motion.delay).toBe(0);
      if (["security-copy-3", "security-report"].includes(motion.target)) {
        expect(motion.frames[0].translate).toBe("0px 12px");
      } else {
        const isCopy = motion.target.startsWith("security-copy");
        const left = locale === "ar" ? !isCopy : isCopy;
        expect(motion.frames[0].translate).toBe(`${(width < 768 ? 20 : 48) * (left ? -1 : 1)}px`);
      }
    }
    await groups.first().scrollIntoViewIfNeeded();
    await groups.last().scrollIntoViewIfNeeded();
    expect((await records(page)).filter(item => item.target !== "intro")).toHaveLength(8);
    await root.locator('a[href="/contact"]').click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    expect(errors).toEqual([]);
  });
}

for (const width of [390, 768, 1363]) {
  test(`Security whole hero enters once on direct visit, refresh and menu: ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
    for (const mode of ["direct", "refresh", "menu"]) {
      if (mode === "direct") await page.goto("/security");
      if (mode === "refresh") await page.reload();
      if (mode === "menu") {
        await page.goto("/about");
        await dismissCookies(page);
        await page.locator('button[aria-controls="header-navigation"]').hover();
        await page.locator('#header-navigation a[href="/security"]').click();
        await expect(page).toHaveURL(/\/security$/);
      }
      const intros = () => records(page).then(items => items.filter(item => item.target === "intro"));
      await expect.poll(() => intros().then(items => items.length)).toBe(1);
      expect((await intros())[0]).toMatchObject({ duration: 1150, delay: 0 });
      expect((await intros())[0].frames[0]).toMatchObject({ opacity: "0.25", transform: "translateY(12px)" });
      const hero = page.locator("[data-security-entry]");
      await expect(hero.locator("h1")).toHaveCount(1);
      await expect(hero.locator("img")).toHaveCount(1);
      await expect.poll(() => hero.evaluate(el => el.getAnimations().length)).toBe(0);
      expect(await hero.locator("*").evaluateAll(nodes => nodes.flatMap(node => node.getAnimations()).length)).toBe(0);
      await dismissCookies(page);
      await page.locator('button[aria-controls="header-navigation"]').hover();
      await page.keyboard.press("Escape");
      await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      expect(await intros()).toHaveLength(1);
    }
  });
}

test("rapid scrolling never replays Security entrances or leaves visited content hidden", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/security");
  const groups = page.locator("[data-security-page] [data-home-reveal-group]");
  for (const index of [7, 0, 3, 5, 1, 4, 2, 6, 7, 0]) {
    await groups.nth(index).scrollIntoViewIfNeeded();
    await expect(groups.nth(index)).not.toHaveAttribute("data-home-reveal-state", "pending");
  }
  const motions = (await records(page)).filter(item => item.target !== "intro");
  expect(new Set(motions.map(item => item.target)).size).toBe(motions.length);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const group of await groups.all()) {
    await expect(group).toHaveCSS("opacity", "1");
    await expect(group).toHaveCSS("translate", "none");
  }
});

test("reduced motion shows all Security content immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/security");
  for (const element of await page.locator('[data-security-entry], [data-security-page] [data-home-reveal]').all()) {
    await expect(element).toHaveCSS("animation-name", "none");
    await expect(element).toHaveCSS("opacity", "1");
    await expect(element).toHaveCSS("transform", "none");
    await expect(element).toHaveCSS("translate", "none");
  }
  expect(await records(page)).toEqual([]);
});
