import { expect, test, type Page } from "@playwright/test";

type Entry = { group: string; direction: string; start: number; duration: number; delay: number; distance: string };
const records = (page: Page) => page.evaluate(() => (window as unknown as { scrollEntries: Entry[] }).scrollEntries);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    const entries: Entry[] = [];
    Object.assign(window, { scrollEntries: entries });
    document.addEventListener("animationstart", event => {
      if (!event.animationName.includes("home-scroll-entry")) return;
      const target = event.target as HTMLElement;
      const animation = target.getAnimations().find(item => (item as CSSAnimation).animationName === event.animationName);
      entries.push({
        group: target.closest<HTMLElement>("[data-home-reveal-group]")!.dataset.homeRevealGroup!,
        direction: target.dataset.homeReveal!, start: Number(animation?.startTime),
        duration: Number(animation?.effect?.getTiming().duration), delay: animation?.effect?.getTiming().delay ?? 0,
        distance: getComputedStyle(target).getPropertyValue("--home-reveal-distance").trim(),
      });
    });
  });
});

async function scrollThrough(page: Page) {
  const end = await page.locator("[data-home-faq]").evaluate(node => node.getBoundingClientRect().bottom + scrollY);
  for (let y = 0; y < end; y += 180) {
    await page.evaluate(y => scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await expect.poll(async () => (await records(page)).length).toBe(11);
  await expect.poll(() => page.locator("[data-home-reveal]").evaluateAll(nodes => nodes.flatMap(node => node.getAnimations()).length)).toBe(0);
}

for (const width of [307, 390, 768, 1363]) {
  test(`scroll reveal is directional, once-only and stable at ${width}px`, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: 844 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/");
    await expect(page.locator('[data-home-reveal-state="pending"]')).toHaveCount(11);
    expect(await records(page)).toEqual([]);
    await scrollThrough(page);
    const entries = await records(page);
    const intro = entries.filter(entry => entry.group === "what-we-do");
    expect(intro.map(entry => entry.direction).sort()).toEqual(["left", "right"]);
    expect(intro[0].start).toBe(intro[1].start);
    expect(entries.find(entry => entry.group === "examples")?.direction).toBe("right");
    expect(entries.find(entry => entry.group === "ai-preview")?.direction).toBe("right");
    for (const entry of entries) {
      expect(entry.duration).toBe(1000);
      expect(entry.distance).toBe(width < 768 ? "24px" : "56px");
      if (!["what-we-do", "examples", "ai-preview"].includes(entry.group)) expect(entry.direction).toBe("left");
    }
    expect(entries.filter(entry => entry.group.startsWith("faq-")).map(entry => entry.delay)).toEqual([0, 80, 160, 240]);
    for (const node of await page.locator("[data-home-reveal]").all()) {
      await expect(node).toHaveCSS("opacity", "1");
      await expect(node).toHaveCSS("translate", "none");
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(150);
    await page.locator("[data-home-faq]").scrollIntoViewIfNeeded();
    await page.waitForTimeout(1300);
    expect(await records(page)).toHaveLength(11);
    for (const row of await page.locator("[data-home-faq] details").all()) {
      await row.locator("summary").click();
      await expect(row).toHaveAttribute("open", "");
      await row.locator("summary").click();
      await expect(row).not.toHaveAttribute("open");
    }
    expect(await records(page)).toHaveLength(11);
    expect(errors).toEqual([]);
  });
}

test("rapid jumping then returning reveals skipped content; examples and typing still work", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-home-faq]").scrollIntoViewIfNeeded();
  await expect(page.locator("#home-faq-title")).toHaveCSS("opacity", "1");
  await scrollThrough(page);
  const reject = page.getByRole("button", { name: "Reject all", exact: true });
  if (await reject.isVisible()) await reject.click();
  await page.locator('[data-demo-category="restaurant"]').click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const field = page.locator("[data-planner-field]");
  await field.scrollIntoViewIfNeeded();
  const text = await field.textContent();
  await expect.poll(() => field.textContent()).not.toBe(text);
  await expect(page.locator('[data-bluemind-ai] a[href*="/ask-ai"]')).toBeVisible();
  expect(await records(page)).toHaveLength(11);
});

test("reduced motion, preference changes and keyboard access never leave hidden content", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator('[data-home-reveal-state="shown"]')).toHaveCount(11);
  expect(await records(page)).toEqual([]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await page.locator('[data-bluemind-ai] a[href*="/ask-ai"]').focus();
  await expect(page.locator('[data-home-reveal-group="ai-action"]')).toHaveCSS("opacity", "1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator('[data-home-reveal-state="shown"]')).toHaveCount(11);
  expect(await page.locator("[data-home-reveal]").evaluateAll(nodes => nodes.flatMap(node => node.getAnimations()).length)).toBe(0);
  await page.goto("/faq");
  await expect(page.locator("[data-home-reveal]")).toHaveCount(0);
});

test("Arabic layout retains directions and language changes do not restart completed groups", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 844 });
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "ar"));
  await page.goto("/");
  await expect(page.locator("[data-what-we-do]")).toHaveAttribute("dir", "rtl");
  await scrollThrough(page);
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('button[aria-controls="header-languages"]').click();
  await page.locator('#header-languages [role="menuitemradio"]').filter({ hasText: "English" }).click();
  await expect(page.locator("[data-what-we-do]")).toHaveAttribute("dir", "ltr");
  await expect(page.locator('[data-home-reveal-state="shown"]')).toHaveCount(11);
  expect(await records(page)).toHaveLength(11);
});
