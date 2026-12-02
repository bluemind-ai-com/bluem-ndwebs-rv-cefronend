import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Do not seed the intro's session key: a genuinely new visit must be immediate.
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
  await page.addInitScript(() => {
    const records: Array<{ target: string | null; start: number | null; duration: number | string; delay: number; frames: ComputedKeyframe[] }> = [];
    Object.assign(window, { homeEntryRecords: records });
    document.addEventListener("animationstart", event => {
      if (event.animationName !== "home-first-screen-entry") return;
      const target = event.target as HTMLElement;
      const animation = target.getAnimations().find(item => (item as CSSAnimation).animationName === event.animationName);
      const effect = animation?.effect as KeyframeEffect | null;
      if (!effect) return;
      records.push({ target: target.getAttribute("data-home-entry"), start: animation?.startTime as number | null,
        duration: Number(effect.getTiming().duration), delay: effect.getTiming().delay ?? 0, frames: effect.getKeyframes() });
    });
  });
});

for (const width of [307, 390, 768, 1363]) {
  test(`home enters once in sync on fresh load and each refresh at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    const errors: string[] = [];
    const introRequests: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => {
      if (request.url().includes("/images/intro/")) introRequests.push(request.url());
    });
    for (let visit = 0; visit < 3; visit++) {
      if (visit === 0) await page.goto("/", { waitUntil: "domcontentloaded" });
      else await page.reload({ waitUntil: "domcontentloaded" });
      await expect.poll(() => page.evaluate(() => (window as unknown as { homeEntryRecords: unknown[] }).homeEntryRecords.length)).toBe(3);
      const records = await page.evaluate(() => (window as unknown as { homeEntryRecords: Array<{ target: string; start: number; duration: number; delay: number; frames: Array<{ opacity: string; transform: string }> }> }).homeEntryRecords);
      expect(records.map(record => record.target).sort()).toEqual(["copy", "header", "panels"]);
      expect(Math.max(...records.map(record => record.start)) - Math.min(...records.map(record => record.start))).toBeLessThan(20);
      for (const record of records) {
        expect(record.duration).toBe(1150);
        expect(record.delay).toBe(0);
        expect(record.frames[0]).toMatchObject({ opacity: "0.25", transform: "translateY(12px)" });
        expect(record.frames[1]).toMatchObject({ opacity: "1", transform: "translateY(0px)" });
      }
      await expect.poll(() => page.locator("[data-home-entry]").evaluateAll(nodes => nodes.flatMap(node => node.getAnimations()).length)).toBe(0);
      const stage = page.locator('[data-route="/"]');
      await expect(page.locator("#hero-title")).toBeVisible();
      await expect(page.locator('[data-hero] a[href="/quote"]')).toBeVisible();
      await expect(page.locator('[data-hero] a[href="/ask-ai"]')).toBeVisible();
      await expect(page.locator("[data-website-preview]")).toBeVisible();
      await expect(page.getByRole("dialog", { name: "BlueMind introduction" })).toHaveCount(0);
      await expect(stage.locator("[data-reveal-state]")).toHaveCount(0);
      await expect(stage).not.toHaveAttribute("data-route-transition", "true");
      await expect(stage).toHaveCSS("opacity", "1");
      await expect(stage).toHaveCSS("transform", "none");
      await expect(page.locator("[data-hero]")).toHaveCSS("animation-name", "none");
      const snapshots = await page.evaluate(async () => {
        const selectors = ['[data-route="/"]', '[data-hero]', '#hero-title', '[data-hero-visual]', '[class*="boardMover"]'];
        const samples: Array<Array<{ opacity: string; transform: string; translate: string; animations: number }>> = [];
        for (let frame = 0; frame < 20; frame++) {
          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
          samples.push(selectors.flatMap(selector => Array.from(document.querySelectorAll(selector)).map(node => {
            const style = getComputedStyle(node);
            return { opacity: style.opacity, transform: style.transform, translate: style.translate, animations: node.getAnimations().length };
          })));
        }
        return samples;
      });
      for (const sample of snapshots) {
        for (const element of sample) expect(element).toEqual({ opacity: "1", transform: "none", translate: "none", animations: 0 });
      }
      expect(await page.evaluate(() => sessionStorage.getItem("bluemind:brand-intro:v2"))).toBeNull();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(introRequests).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("desktop card hover, keyboard flip and button hover remain interactive", async ({ page }) => {
  await page.setViewportSize({ width: 1363, height: 1000 });
  await page.goto("/");
  const reject = page.getByRole("button", { name: "Reject all", exact: true });
  if (await reject.isVisible()) await reject.click();
  const card = page.locator("[data-website-preview]");
  const inner = card.locator("[data-flip-inner]");
  await expect(inner).toHaveCSS("transition-duration", "0.78s");
  await card.hover();
  await expect.poll(() => inner.evaluate(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).m11)).toBeLessThan(-0.99);
  await page.mouse.move(4, 4);
  await expect(inner).toHaveCSS("transform", "none");
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(card).toHaveAttribute("data-flipped", "true");
  await page.keyboard.press("Space");
  await expect(card).toHaveAttribute("data-flipped", "false");
  const quote = page.locator('[data-hero] a[href="/quote"]');
  await quote.hover();
  await expect.poll(() => quote.evaluate(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).m42)).toBe(-2);
});

test("menu, language controls and scrolling do not replay the entrance", async ({ page }) => {
  await page.setViewportSize({ width: 1363, height: 1000 });
  await page.goto("/");
  await expect.poll(() => page.locator("[data-home-entry]").evaluateAll(nodes => nodes.flatMap(node => node.getAnimations()).length)).toBe(0);
  const menu = page.locator('button[aria-controls="header-navigation"]');
  await menu.hover();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await page.locator('button[aria-controls="header-languages"]').click();
  await page.keyboard.press("Escape");
  await page.evaluate(() => scrollTo(0, 700));
  await page.evaluate(() => scrollTo(0, 0));
  expect(await page.evaluate(() => (window as unknown as { homeEntryRecords: unknown[] }).homeEntryRecords.length)).toBe(3);
  expect(await page.locator("[data-home-entry]").evaluateAll(nodes => nodes.flatMap(node => node.getAnimations()).length)).toBe(0);
});

test("reduced motion shows the first screen immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const entry of await page.locator("[data-home-entry]").all()) {
    await expect(entry).toHaveCSS("animation-name", "none");
    await expect(entry).toHaveCSS("opacity", "1");
    await expect(entry).toHaveCSS("transform", "none");
  }
});

test("touch card still flips on tap", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 1000 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
  await page.goto("/");
  const reject = page.getByRole("button", { name: "Reject all", exact: true });
  if (await reject.isVisible()) await reject.tap();
  const card = page.locator("[data-website-preview]");
  await card.tap();
  await expect(card).toHaveAttribute("data-flipped", "true");
  await card.tap();
  await expect(card).toHaveAttribute("data-flipped", "false");
  await context.close();
});

test("internal pages keep their reveals and home never runs the old shared transition", async ({ page }) => {
  await page.goto("/services", { waitUntil: "networkidle" });
  const internal = page.locator('[data-route="/services"]');
  await expect(page.locator('[data-home-entry="header"]')).toHaveCSS("animation-name", "none");
  await expect(internal).toHaveAttribute("data-reveal-ready", "true");
  expect(await internal.locator("[data-reveal-state]").count()).toBeGreaterThan(0);
  await page.locator('header[data-scrolled] a[href="/"]').click();
  await expect(page).toHaveURL(/\/$/);
  const home = page.locator('[data-route="/"]');
  await expect(home).not.toHaveAttribute("data-reveal-ready");
  await expect(home.locator("[data-reveal-state]")).toHaveCount(0);
  expect(await home.evaluate(node => node.getAnimations().length)).toBe(0);
  await page.goBack();
  await expect(internal).toHaveAttribute("data-reveal-ready", "true");
  await page.goForward();
  await expect(home).not.toHaveAttribute("data-reveal-ready");
  await expect(page.getByRole("dialog", { name: "BlueMind introduction" })).toHaveCount(0);
});
