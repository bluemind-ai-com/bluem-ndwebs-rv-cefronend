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
  test(`centered titles and stationary shared panel at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/");
    const header = page.locator("header[data-scrolled]");
    const nav = header.getByRole("navigation");
    await expect(nav.getByRole("button")).toHaveText(groups.map(group => group.label));
    const centers: number[] = [];
    for (const group of groups) {
      const box = (await nav.getByRole("button", { name: group.label, exact: true }).boundingBox())!;
      expect(box.width).toBeGreaterThan(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      centers.push(box.x + box.width / 2);
    }
    expect(centers[1]).toBeCloseTo(width / 2, 0);
    expect(centers[1] - centers[0]).toBeCloseTo(centers[2] - centers[1], 0);
    const logo = (await header.getByRole("link", { name: "BlueMind Web Service home" }).boundingBox())!;
    const language = (await header.locator('[aria-controls="header-languages"]').boundingBox())!;
    expect(logo.x + logo.width).toBeLessThan(language.x);
    const panel = header.locator("[data-index]");
    let bounds: Awaited<ReturnType<typeof panel.boundingBox>> = null;
    for (const group of groups) {
      await nav.getByRole("button", { name: group.label, exact: true }).hover();
      await expect(panel).toHaveAttribute("data-open", "true");
      await page.waitForTimeout(330);
      const menu = header.getByRole("menu", { name: group.label, exact: true });
      await expect(menu.getByRole("menuitem")).toHaveText(group.links.map(([label]) => label));
      for (const [label, href] of group.links) {
        await expect(menu.getByRole("menuitem", { name: label, exact: true })).toHaveAttribute("href", href);
      }
      const box = (await panel.boundingBox())!;
      if (bounds) expect(box).toEqual(bounds);
      bounds = box;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await menu.getByRole("menuitem").first().hover();
      await page.waitForTimeout(250);
      await expect(panel).toHaveAttribute("data-open", "true");
    }
    await expect(panel.getByRole("button")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`header-${width}.png`) });
    await page.mouse.click(width / 2, 780);
    await expect(panel).toHaveAttribute("data-open", "false");
    expect(errors).toEqual([]);
  });
}

test("directional sliding, rapid changes, keyboard and reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/about");
  const trigger = (id: string) => page.locator(`#desktop-nav-trigger-${id}`);
  const panel = page.locator("header [data-index]");
  const track = panel.locator('[class*="dropdownTrack"]');
  const offset = () => track.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);
  await trigger("services").hover();
  await trigger("pricing").hover();
  await page.waitForTimeout(340);
  const middle = await offset();
  await trigger("company").hover();
  await page.waitForTimeout(340);
  expect(await offset()).toBeLessThan(middle);
  await trigger("services").hover();
  await trigger("company").hover();
  await trigger("pricing").hover();
  await page.waitForTimeout(340);
  expect(await offset()).toBeCloseTo(middle, 0);
  await trigger("pricing").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Pricing", exact: true })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Subscriptions" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("data-open", "false");
  await expect(trigger("pricing")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(trigger("company")).toHaveAttribute("aria-expanded", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(track).toHaveCSS("transition-duration", "0s");
});

test("touch switching, localization and mutually exclusive language menu", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem("bluemind-language", "en"));
  await page.goto("/");
  const panel = page.locator("header [data-index]");
  for (const group of groups) {
    await page.locator(`#desktop-nav-trigger-${group.id}`).tap();
    await expect(panel).toHaveAttribute("data-open", "true");
    await expect(page.locator(`#desktop-nav-trigger-${group.id}`)).toHaveAttribute("aria-expanded", "true");
  }
  await page.locator('[aria-controls="header-languages"]').tap();
  await expect(panel).toHaveAttribute("data-open", "false");
  await page.getByRole("menuitemradio", { name: /Svenska/ }).tap();
  await expect(page.locator("#desktop-nav-trigger-pricing")).toHaveText("Priser & abonnemang");
  await page.locator('[aria-controls="header-languages"]').tap();
  await page.locator('[role="menuitemradio"]').last().tap();
  await page.locator("#desktop-nav-trigger-company").tap();
  await expect(panel).toHaveAttribute("data-open", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await context.close();
});

test("every grouped link retains its destination and navigates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const group of groups) {
    for (const [label, href] of group.links) {
      await page.goto("/");
      await page.locator(`#desktop-nav-trigger-${group.id}`).hover();
      await page.getByRole("menuitem", { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.locator("header [data-index][data-open=true]")).toHaveCount(0);
    }
  }
});
