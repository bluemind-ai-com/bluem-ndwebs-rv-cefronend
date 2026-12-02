import { expect, test, type Page } from "@playwright/test";
import { workSteps, workflowHeadline } from "../../app/about/about-content";
import ar from "../../messages/ar.json";
import sv from "../../messages/sv.json";

type Entry = { target: string; start: number; duration: number; delay: number; frames: Array<{ opacity: string; transform: string; translate: string }> };
const records = (page: Page) => page.evaluate(() => (window as unknown as { workflowEntries: Entry[] }).workflowEntries);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const records: unknown[] = [];
    Object.assign(window, { workflowEntries: records });
    document.addEventListener("animationstart", event => {
      const target = event.target as HTMLElement;
      const entry = event.animationName === "workflow-first-screen-entry";
      if (!entry && !(target.closest(".workflow-page") && event.animationName.includes("home-scroll-entry"))) return;
      const animation = target.getAnimations().find(item => (item as CSSAnimation).animationName === event.animationName);
      const effect = animation?.effect as KeyframeEffect;
      records.push({ target: entry ? (target.hasAttribute("data-workflow-entry") ? "intro" : "header") : target.dataset.homeRevealGroup,
        start: animation?.startTime, duration: effect.getTiming().duration, delay: effect.getTiming().delay, frames: effect.getKeyframes() });
    });
  });
});

async function dismissCookies(page: Page) {
  const reject = page.getByRole("button", { name: /^(Reject all|Avvisa alla|رفض الكل)$/ });
  if (await reject.isVisible()) await reject.click();
}

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [307, 390, 768, 1363]) {
    test(`workflow content, left reveals and assistant link: ${locale} ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(locale => localStorage.setItem("bluemind-language", locale), locale);
      const translate = (text: string) => locale === "en" ? text : (locale === "ar" ? ar : sv)[text as keyof typeof ar];
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/how-we-work");
      const root = page.locator(".workflow-page");
      await expect(root.locator("h1")).toHaveText(translate("How We Work"));
      await expect(root.locator("header p")).toHaveCount(1);
      await expect(root.locator("header p")).toHaveText(translate(workflowHeadline));
      const content = root.locator("[data-workflow-entry]").locator("..");
      const bounds = (await content.boundingBox())!;
      expect(bounds.width).toBeLessThanOrEqual(760);
      expect(Math.abs(bounds.x + bounds.width / 2 - width / 2)).toBeLessThan(2);
      for (const element of await root.locator("header h1, header p").all()) {
        await expect(element).toHaveCSS("text-align", "center");
        const box = (await element.boundingBox())!;
        expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
      }
      await expect(root.locator("[data-page-reveal-group], [data-reveal-state]")).toHaveCount(0);
      await expect(root.locator('[aria-label="How We Work principles"]')).toHaveCount(0);
      await expect(page.locator('[data-route="/how-we-work"]')).not.toHaveAttribute("data-route-transition");
      await dismissCookies(page);
      const steps = root.locator("[data-home-reveal-group]");
      await expect(steps).toHaveCount(7);
      for (let index = 0; index < workSteps.length; index++) {
        const step = steps.nth(index);
        await step.scrollIntoViewIfNeeded();
        await expect(step.locator("h2")).toHaveText(translate(workSteps[index].title));
        await expect(step.locator("ul li")).toHaveText(translate(workSteps[index].points[0]));
        await expect(step).toHaveCSS("opacity", "1");
        await expect.poll(() => step.evaluate(el => el.getAnimations().length)).toBe(0);
        expect(await step.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        await expect(step).toHaveCSS("translate", "none");
        for (const element of await step.locator('div[aria-hidden="true"], h2, ul li, a').all()) {
          await expect(element).toHaveCSS("text-align", "center");
          const box = (await element.boundingBox())!;
          expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
          expect(box.width).toBeLessThanOrEqual(700);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
      const motions = (await records(page)).filter(item => item.target.startsWith("how-step-"));
      expect(motions.map(item => item.target).sort()).toEqual(workSteps.map((_, index) => `how-step-${index + 1}`));
      for (const motion of motions) {
        expect(motion.duration).toBe(1000);
        expect(motion.delay).toBe(0);
        expect(motion.frames[0].translate).toBe(`${width < 768 ? -20 : -48}px`);
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await steps.last().scrollIntoViewIfNeeded();
      expect((await records(page)).filter(item => item.target.startsWith("how-step-")).length).toBe(7);
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.screenshot({ path: testInfo.outputPath(`workflow-${locale}-${width}.png`), fullPage: true });
      const link = root.getByRole("link", { name: translate("Share your idea"), exact: true });
      await link.click();
      await expect(page).toHaveURL(/\/ask-ai$/);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("textarea")).toHaveAttribute("aria-label", { en: "Message", sv: "Meddelande", ar: "رسالة" }[locale]);
      expect(await page.evaluate(() => localStorage.getItem("bluemind-language"))).toBe(locale);
      expect(errors).toEqual([]);
    });
  }
}

for (const width of [390, 768, 1363]) {
  test(`intro and header enter together from menu, deep link and refresh at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
    for (const mode of ["direct", "refresh", "menu"]) {
      if (mode === "direct") await page.goto("/how-we-work");
      if (mode === "refresh") await page.reload();
      if (mode === "menu") {
        await page.goto("/");
        await dismissCookies(page);
        await page.locator('button[aria-controls="header-navigation"]').hover();
        await page.locator('#header-navigation a[href="/how-we-work"]').click();
        await expect(page).toHaveURL(/\/how-we-work$/);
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
      await expect.poll(() => page.locator("[data-workflow-entry]").evaluate(el => el.getAnimations().length)).toBe(0);
      await expect(page.locator('[data-home-reveal-group="how-step-1"]')).toHaveCSS("opacity", "1");
      await page.locator('button[aria-controls="header-navigation"]').hover();
      await page.keyboard.press("Escape");
      await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
      expect((await intros()).length).toBe(2);
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    }
  });
}

test("reduced motion is immediate and rapid scrolling never replays steps", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/how-we-work");
  await expect(page.locator("[data-workflow-entry]")).toHaveCSS("animation-name", "none");
  await expect(page.locator('[data-home-entry="header"]')).toHaveCSS("animation-name", "none");
  await expect(page.locator('.workflow-page [data-home-reveal-state="shown"]')).toHaveCount(7);
  expect((await records(page)).length).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  const steps = page.locator(".workflow-page [data-home-reveal-group]");
  for (const index of [6, 0, 3, 5, 1, 4, 2, 6, 0]) {
    await steps.nth(index).scrollIntoViewIfNeeded();
    await expect(steps.nth(index)).not.toHaveAttribute("data-home-reveal-state", "pending");
  }
  const motions = (await records(page)).filter(item => item.target.startsWith("how-step-"));
  expect(new Set(motions.map(item => item.target)).size).toBe(motions.length);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
