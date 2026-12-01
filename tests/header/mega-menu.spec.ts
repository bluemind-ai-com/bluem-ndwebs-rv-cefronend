import { expect, test } from "@playwright/test";

const groups = [
  { id: "services", label: "Services", links: [["Services", "/services"], ["Website Templates", "/templates"], ["BlueMind AI", "/ask-ai"]] },
  { id: "pricing", label: "Pricing & Plans", links: [["Pricing", "/quote"], ["Subscriptions", "/care"]] },
  { id: "company", label: "Company & Help", links: [["About Us", "/about"], ["How We Work", "/how-we-work"], ["Contact Us", "/contact"], ["FAQ", "/faq"], ["Security", "/security"]] },
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
});

for (const width of [307, 375, 390, 430, 768, 1024, 1440]) {
  test(`one Menu button, centered three-column panel and pointer bridge at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/");
    const header = page.locator("header[data-scrolled]");
    const menuButton = header.locator('[aria-controls="header-navigation"]');
    const panel = page.locator("#header-navigation");
    await expect(menuButton).toHaveText("Menu");
    await expect(panel).toBeHidden();
    await expect(header.locator('[id^="desktop-nav-trigger-"]')).toHaveCount(0);
    const logo = (await header.getByRole("link", { name: "BlueMind Web Service home" }).boundingBox())!;
    const language = (await header.locator('[aria-controls="header-languages"]').boundingBox())!;
    const button = (await menuButton.boundingBox())!;
    expect(logo.x + logo.width).toBeLessThanOrEqual(language.x);
    expect(language.x + language.width).toBeLessThan(button.x);
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.x + button.width).toBeLessThanOrEqual(width);
    await menuButton.hover();
    await expect(panel).toHaveAttribute("data-open", "true");
    await menuButton.click();
    await expect(panel).toHaveAttribute("data-open", "true");
    const box = (await panel.boundingBox())!;
    expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
    expect(box.x + box.width).toBeGreaterThanOrEqual(button.x + button.width / 2);
    // Move straight down from the trigger through the gap, then pause on the panel.
    await page.mouse.move(button.x + button.width / 2, box.y + 16, { steps: 12 });
    await page.waitForTimeout(300);
    await expect(panel).toHaveAttribute("data-open", "true");
    await expect(panel.getByRole("heading")).toHaveText(groups.map(group => group.label));
    await expect(panel.getByRole("link")).toHaveCount(10);
    let previousRight = 0;
    let firstTop: number | undefined;
    for (const group of groups) {
      const section = panel.locator(`section[aria-labelledby="header-heading-${group.id}"]`);
      const bounds = (await section.boundingBox())!;
      expect(bounds.x).toBeGreaterThan(previousRight);
      previousRight = bounds.x + bounds.width;
      firstTop ??= bounds.y;
      expect(bounds.y).toBeCloseTo(firstTop, 0);
      await expect(section.getByRole("link")).toHaveText(group.links.map(([label]) => label));
      for (const [label, href] of group.links) {
        const link = section.getByRole("link", { name: label, exact: true });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
        expect(await link.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      }
      await expect(section.getByRole("heading")).toHaveCSS("border-bottom-width", "1px");
      await section.getByRole("link").first().hover();
      await expect(panel).toHaveAttribute("data-open", "true");
    }
    await expect(panel.locator("img, button")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`header-${width}.png`) });
    await page.mouse.click(width / 2, 780);
    await expect(panel).toHaveAttribute("data-open", "false");
    expect(errors).toEqual([]);
  });
}

test("keyboard, Escape, Tab dismissal and reduced motion", async ({ page }) => {
  await page.goto("/about");
  const trigger = page.locator('[aria-controls="header-navigation"]');
  const panel = page.locator("#header-navigation");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(panel).toHaveAttribute("data-open", "true");
  await page.keyboard.press("ArrowDown");
  await expect(panel.getByRole("link").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(panel.getByRole("link", { name: "Security" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("data-open", "false");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(panel.getByRole("link", { name: "Security" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(panel).toHaveAttribute("data-open", "false");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(panel).toHaveCSS("transition-duration", "0s");
});

test("touch toggling, languages and short-screen scrolling", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 307, height: 440 }, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
  await page.goto("/");
  const trigger = page.locator('[aria-controls="header-navigation"]');
  const panel = page.locator("#header-navigation");
  await trigger.tap();
  await expect(panel).toHaveAttribute("data-open", "true");
  await trigger.tap();
  await expect(panel).toHaveAttribute("data-open", "false");
  await trigger.tap();
  await page.locator('[aria-controls="header-languages"]').tap();
  await expect(panel).toHaveAttribute("data-open", "false");
  await page.getByRole("menuitemradio", { name: /Svenska/ }).tap();
  await trigger.tap();
  await expect(panel.getByRole("heading").nth(1)).toHaveText("Priser & abonnemang");
  await page.locator('[aria-controls="header-languages"]').tap();
  await page.locator('[role="menuitemradio"]').last().tap();
  await trigger.tap();
  await expect(panel).toHaveAttribute("data-open", "true");
  const viewport = panel.locator('[class*="dropdownViewport"]');
  const bounds = (await viewport.boundingBox())!;
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(440);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await context.close();
});

test("all ten existing destinations navigate and close the panel", async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const group of groups) {
    for (const [label, href] of group.links) {
      await page.goto("/");
      await page.locator('[aria-controls="header-navigation"]').hover();
      await page.locator("#header-navigation").getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.locator('#header-navigation[data-open="true"]')).toHaveCount(0);
    }
  }
});
