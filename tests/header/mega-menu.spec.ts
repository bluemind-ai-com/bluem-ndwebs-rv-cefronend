import { expect, test } from "@playwright/test";

const groups = [
  { id: "services", label: "Services", links: [["Services", "/services"], ["Website Templates", "/templates"], ["BlueMind AI", "/ask-ai"]] },
  { id: "pricing", label: "Pricing & Plans", links: [["Pricing", "/quote"], ["Subscriptions", "/care"]] },
  { id: "company", label: "Company & Help", links: [["About Us", "/about"], ["How We Work", "/how-we-work"], ["Contact Us", "/contact"], ["FAQ", "/faq"], ["Security", "/security"]] },
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
  });
});

for (const width of [307, 375, 390, 430, 768, 1024, 1440, 1920]) {
  test(`responsive Menu layout and pointer bridge at ${width}px`, async ({ page }, testInfo) => {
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
    const surface = panel.locator('[class*="dropdownViewport"]');
    const surfaceBox = (await surface.boundingBox())!;
    expect(surfaceBox.x + surfaceBox.width / 2).toBeCloseTo(width / 2, 0);
    // The transparent bridge must allow a slow horizontal move into the compact panel.
    await page.mouse.move(surfaceBox.x + surfaceBox.width - 8, box.y + 16, { steps: 24 });
    await page.waitForTimeout(300);
    await expect(panel).toHaveAttribute("data-open", "true");
    if (width >= 768) {
      await expect(panel.getByRole("heading")).toHaveCount(0);
      expect(surfaceBox.width).toBeCloseTo(Math.min(900, width - 48), 0);
      expect(logo.x).toBeCloseTo(surfaceBox.x, 0);
      expect(button.x + button.width).toBeCloseTo(surfaceBox.x + surfaceBox.width, 0);
      expect(surfaceBox.height).toBeGreaterThan(350);
      await expect(surface).toHaveCSS("padding-top", "32px");
      await expect(surface).toHaveCSS("padding-left", width <= 900 ? "24px" : "32px");
      const links = panel.getByRole("link");
      const slot = panel.locator('[class*="dropdownAdSlot"]');
      await expect(slot).toBeVisible();
      await expect(slot).toHaveCSS("background-color", "rgb(246, 247, 248)");
      await expect(slot).toHaveCSS("padding", "32px 20px");
      await expect(slot.getByText("Announcement", { exact: true })).toHaveCSS("color", "rgb(20, 45, 78)");
      await expect(slot.getByText("Announcement", { exact: true })).toHaveCSS("font-weight", "600");
      await expect(slot.getByText("Announcement", { exact: true })).toBeVisible();
      await expect(slot.getByText("Share your idea. Our team builds your website.", { exact: true })).toBeVisible();
      await expect(slot.getByRole("link")).toHaveCount(2);
      await expect(slot.getByRole("link").first()).toHaveAttribute("href", "/ask-ai");
      const tryLink = (await slot.getByRole("link", { name: "Try BlueMind AI" }).boundingBox())!;
      const learnLink = (await slot.getByRole("link", { name: "Learn more" }).boundingBox())!;
      expect(tryLink.y).toBeCloseTo(learnLink.y, 0);
      expect(tryLink.x + tryLink.width).toBeLessThan(learnLink.x);
      const image = slot.getByRole("img");
      await expect(image).toBeVisible();
      await expect(image).toHaveAttribute("aria-label", "BlueMind AI - Plan your website with BlueMind AI");
      await expect(image.getByText("BlueMind AI", { exact: true })).toBeVisible();
      await expect(image.getByText("Plan your website with BlueMind AI", { exact: true })).toBeVisible();
      await expect(image.locator("img")).toHaveCount(0);
      for (const text of await image.locator("span").all()) {
        expect(await text.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      }
      const imageBox = (await image.boundingBox())!;
      expect(imageBox.width / imageBox.height).toBeCloseTo(1280 / 720, 2);
      const slotBox = (await slot.boundingBox())!;
      expect(slotBox.width / (surfaceBox.width - (width <= 900 ? 50 : 66))).toBeCloseTo(0.4, 2);
      for (let row = 0; row < 5; row += 1) {
        const left = (await links.nth(row).boundingBox())!;
        const middle = (await links.nth(row + 5).boundingBox())!;
        expect(left.y).toBeCloseTo(middle.y, 0);
        expect(left.height).toBeCloseTo(middle.height, 0);
        expect(left.height).toBeCloseTo(48, 0);
        await expect(links.nth(row)).toHaveCSS("font-size", "16px");
        const name = (await links.nth(row).locator('[class*="dropdownLinkName"]').boundingBox())!;
        const description = links.nth(row).locator('[class*="dropdownLinkDescription"]');
        const descriptionBox = (await description.boundingBox())!;
        expect(descriptionBox.y - name.y - name.height).toBeCloseTo(4, 0);
        expect(descriptionBox.height).toBeCloseTo(20, 0);
        await expect(description).toHaveCSS("font-size", "13px");
        expect(await description.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
        if (row > 0) {
          const previous = (await links.nth(row - 1).boundingBox())!;
          expect(left.y - previous.y - previous.height).toBeCloseTo(18, 0);
        }
        expect(left.x + left.width).toBeLessThan(middle.x);
        expect(middle.x + middle.width).toBeLessThan(slotBox.x);
        expect(left.width).toBeCloseTo(middle.width, 0);
        expect(slotBox.width).toBeGreaterThan(left.width);
      }
      const lastDescription = (await links.nth(9).locator('[class*="dropdownLinkDescription"]').boundingBox())!;
      expect(slotBox.y + slotBox.height - lastDescription.y - lastDescription.height).toBeCloseTo(32, 0);
    } else {
      await expect(panel.getByRole("heading")).toHaveText(groups.map(group => group.label));
      await expect(panel.locator('[class*="dropdownAdSlot"]')).toBeHidden();
    }
    await expect(panel.getByRole("link")).toHaveCount(width >= 768 ? 12 : 10);
    let previousRight = 0;
    let firstTop: number | undefined;
    for (const group of groups) {
      const section = panel.locator(`section[aria-labelledby="header-heading-${group.id}"]`);
      if (width < 768) {
        const bounds = (await section.boundingBox())!;
        expect(bounds.x).toBeGreaterThan(previousRight);
        previousRight = bounds.x + bounds.width;
        firstTop ??= bounds.y;
        expect(bounds.y).toBeCloseTo(firstTop, 0);
        await expect(section.getByRole("heading")).toHaveCSS("border-bottom-width", "1px");
      }
      await expect(section.locator('[class*="dropdownLinkName"]')).toHaveText(group.links.map(([label]) => label));
      for (const description of await section.locator('[class*="dropdownLinkDescription"]').all()) {
        if (width >= 768) await expect(description).toBeVisible();
        else await expect(description).toBeHidden();
      }
      for (const [label, href] of group.links) {
        const link = section.getByRole("link", { name: label, exact: true });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
        expect(await link.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      }
      await section.getByRole("link").first().hover();
      await expect(panel).toHaveAttribute("data-open", "true");
    }
    await expect(panel.locator("button")).toHaveCount(0);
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
  await expect(panel.getByRole("link", { name: "Learn more" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("data-open", "false");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(panel.getByRole("link", { name: "Learn more" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(panel).toHaveAttribute("data-open", "false");
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await trigger.focus();
    await page.keyboard.press("ArrowUp");
    await expect(panel.getByRole("link", { name: "Learn more" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(panel).toHaveAttribute("data-open", "false");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(panel).toHaveCSS("transition-duration", "0s");
  await page.setViewportSize({ width: 390, height: 844 });
  await trigger.focus();
  await page.keyboard.press("ArrowUp");
  await expect(panel.getByRole("link", { name: "Security" })).toBeFocused();
});

test("announcement links open the BlueMind AI page and the existing chat", async ({ page }) => {
  await page.goto("/");
  await page.locator('[aria-controls="header-navigation"]').hover();
  const card = page.getByRole("complementary", { name: "BlueMind AI announcement" });
  await card.getByRole("link", { name: "Learn more" }).click();
  await expect(page).toHaveURL(/\/about-bluemind-ai$/);
  await expect(page.getByRole("heading", { name: "BlueMind AI", exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator("header[data-scrolled]")).toBeVisible();
  await expect(page.locator("footer")).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("heading", { name: "BlueMind AI", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.locator('[aria-controls="header-navigation"]').hover();
  await card.getByRole("link", { name: "Try BlueMind AI" }).click();
  await expect(page).toHaveURL(/\/ask-ai$/);
  await expect(page.locator("textarea").first()).toBeVisible();
});

test("announcement artwork stays consistent when switching languages", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  for (const language of [/Svenska/, /العربية/]) {
    await page.locator('[aria-controls="header-languages"]').click();
    await page.getByRole("menuitemradio", { name: language }).click();
    await page.locator('[aria-controls="header-navigation"]').click();
    const artwork = page.getByRole("img", { name: "BlueMind AI - Plan your website with BlueMind AI", exact: true });
    await expect(artwork).toBeVisible();
    await expect(artwork.getByText("BlueMind AI", { exact: true })).toHaveCSS("font-family", 'Georgia, "Times New Roman", serif');
    await expect(artwork.getByText("Plan your website with BlueMind AI", { exact: true })).toHaveCSS("font-family", "Arial, sans-serif");
    for (const description of await page.locator('#header-navigation [class*="dropdownLinkDescription"]').all()) {
      await expect(description).toBeVisible();
      expect(await description.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      await expect(description).toHaveCSS("white-space", "normal");
    }
    await page.keyboard.press("Escape");
  }
});

test("iPad touch opens both announcement destinations", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
  });
  await page.goto("/");
  const trigger = page.locator('[aria-controls="header-navigation"]');
  const card = page.getByRole("complementary", { name: "BlueMind AI announcement" });
  await trigger.tap();
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "Learn more" }).tap();
  await expect(page).toHaveURL(/\/about-bluemind-ai$/);
  await expect(page.getByRole("heading", { name: "BlueMind AI", exact: true })).toBeVisible();
  await page.goBack();
  await trigger.tap();
  await card.getByRole("link", { name: "Try BlueMind AI" }).tap();
  await expect(page).toHaveURL(/\/ask-ai$/);
  await expect(page.locator("textarea").first()).toBeVisible();
  await context.close();
});

test("touch toggling, languages and short-screen scrolling", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 307, height: 440 }, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
  });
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

for (const width of [768, 1363]) {
  for (const locale of ["en", "ar", "sv"]) {
    test(`compact menu alignment and translated copy in ${locale} at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 1024 });
      await page.goto("/", { waitUntil: "networkidle" });
      if (locale !== "en") {
        await page.locator('[aria-controls="header-languages"]').click();
        await page.getByRole("menuitemradio", { name: locale === "ar" ? /العربية/ : /Svenska/ }).click();
      }
      await page.evaluate(() => document.fonts.ready);
      const trigger = page.locator('[aria-controls="header-navigation"]');
      await trigger.hover();
      const panel = page.locator('#header-navigation [class*="dropdownViewport"]');
      await expect.poll(() => panel.evaluate(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).m42)).toBe(0);
      const box = (await panel.boundingBox())!;
      expect(box.width).toBeCloseTo(Math.min(900, width - 48), 0);
      const logo = (await page.locator('header[data-scrolled] a[href="/"]').boundingBox())!;
      const button = (await trigger.boundingBox())!;
      expect(logo.x).toBeCloseTo(box.x, 0);
      expect(button.x + button.width).toBeCloseTo(box.x + box.width, 0);
      const links = panel.locator("section a");
      await expect(links).toHaveCount(10);
      for (let index = 0; index < 10; index++) {
        const link = links.nth(index);
        await expect(link).toHaveCSS("font-size", "16px");
        const description = link.locator('[class*="dropdownLinkDescription"]');
        await expect(description).toBeVisible();
        await expect(description).toHaveCSS("font-size", "13px");
        expect(await link.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
        const name = (await link.locator('[class*="dropdownLinkName"]').boundingBox())!;
        const descBox = (await description.boundingBox())!;
        expect(descBox.y - name.y - name.height).toBeCloseTo(4, 0);
        if (index < 5) {
          const other = (await links.nth(index + 5).boundingBox())!;
          expect(name.y).toBeCloseTo(other.y, 0);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await panel.screenshot({ path: testInfo.outputPath(`menu-${locale}-${width}.png`) });
    });
  }
}
