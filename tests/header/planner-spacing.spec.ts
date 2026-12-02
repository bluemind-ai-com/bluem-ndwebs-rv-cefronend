import { expect, test } from "@playwright/test";

const cases = [
  { width: 307, locale: "en", label: "Try BlueMind AI", bridge: "Don\u2019t see your idea here?" },
  { width: 390, locale: "en", label: "Try BlueMind AI", bridge: "Don\u2019t see your idea here?" },
  { width: 768, locale: "en", label: "Try BlueMind AI", bridge: "Don\u2019t see your idea here?" },
  { width: 1363, locale: "en", label: "Try BlueMind AI", bridge: "Don\u2019t see your idea here?" },
  { width: 1363, locale: "sv", label: "Prova BlueMind AI", bridge: "Ser du inte din id\u00e9 h\u00e4r?" },
  { width: 1363, locale: "ar", label: "جرّب BlueMind AI", bridge: "ما لقيت فكرتك بين الأمثلة؟" },
];

for (const { width, locale, label, bridge } of cases) {
  test(`single planner invitation and exact spacing at ${width}px in ${locale}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(language => {
      localStorage.setItem("bluemind-language", language);
      sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
    }, locale);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/");
    const section = page.locator("[data-bluemind-ai]");
    const transition = section.locator("[data-ai-transition]");
    const field = section.locator("[data-planner-field]");
    const link = section.getByRole("link", { name: label });
    await expect(transition).toHaveText(bridge);
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/ask-ai?source=homepage-planner&new=1");
    await expect(page.locator('[data-what-we-do] a[href*="/ask-ai"]')).toHaveCount(1);
    await expect(page.locator("[data-demo-category]")).toHaveCount(16);
    await expect(field).toHaveAttribute("role", "status");
    await expect(section.locator("input, textarea, [contenteditable=true]")).toHaveCount(0);
    await expect(field).not.toBeEmpty();
    const bridgeBox = (await transition.boundingBox())!;
    const headingBox = (await section.locator("h2").boundingBox())!;
    const fieldBox = (await field.boundingBox())!;
    const linkBox = (await link.boundingBox())!;
    expect(headingBox.y - bridgeBox.y - bridgeBox.height).toBeCloseTo(28, 0);
    expect(linkBox.y - fieldBox.y - fieldBox.height).toBeGreaterThanOrEqual(28);
    expect(linkBox.y - fieldBox.y - fieldBox.height).toBeLessThanOrEqual(32);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`planner-${width}-${locale}.png`) });
    await link.click();
    await expect(page).toHaveURL(/\/ask-ai\?source=homepage-planner&new=1$/);
    await expect(page.locator("textarea").first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("planner remains an animated visual preview", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
  });
  await page.goto("/");
  const field = page.locator("[data-planner-field]");
  await field.scrollIntoViewIfNeeded();
  const initial = await field.textContent();
  await expect.poll(() => field.textContent()).not.toBe(initial);
  await field.click();
  await expect(page).toHaveURL(/\/$/);
});
