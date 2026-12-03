import { expect, test } from "@playwright/test";
import { securityCopy } from "../../app/security/copy";

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [307, 390, 768, 1363]) {
    test(`security guidance and contact: ${locale} ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(locale => {
        localStorage.setItem("bluemind-language", locale);
      }, locale);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/security");
      const dismissCookies = page.getByRole("button", { name: /^(Reject all|Avvisa alla|رفض الكل)$/ });
      await dismissCookies.click();
      const root = page.locator("[data-security-page]");
      const copy = securityCopy[locale];
      await expect(root).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(root.locator("h1")).toHaveText(copy.title);
      await expect(root.locator("h2")).toHaveText([...copy.groups.map(group => group.title), copy.report.title]);
      await expect(root.locator("img")).toHaveCount(1);
      await expect.poll(() => root.locator("img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect(root.locator('[class*="diagramGlow"]')).toHaveCount(3);
      for (let index = 0; index < copy.groups.length; index++) {
        const section = root.locator(`section[aria-labelledby="security-group-${index}"]`);
        await section.scrollIntoViewIfNeeded();
        await expect(section.locator("p")).toHaveText(copy.groups[index].paragraphs);
        // Mobile text and artwork enter independently as each reaches the viewport.
        for (const entrance of await section.locator("[data-home-reveal]").all()) {
          await entrance.scrollIntoViewIfNeeded();
          await expect(entrance).toHaveCSS("opacity", "1");
          await expect.poll(() => entrance.evaluate(el => el.getAnimations().length)).toBe(0);
        }
        expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
      await expect(root).not.toContainText(/Test site|repository|not verified|frontend|backend|نسخة التست|المستودع|kodprojekt|Test-frontend/i);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(root.getByRole("link", { name: "contact@bluemindwebservice.com" })).toHaveAttribute("href", "mailto:contact@bluemindwebservice.com");
      const contact = root.getByRole("link", { name: copy.report.contact, exact: true });
      await contact.scrollIntoViewIfNeeded();
      await expect(contact).toHaveCSS("color", "rgb(255, 255, 255)");
      await expect(contact).toHaveCSS("background-color", "rgb(20, 36, 59)");
      await contact.hover();
      await expect(contact).toHaveCSS("color", "rgb(255, 255, 255)");
      await expect(contact).toHaveCSS("background-color", "rgb(23, 74, 135)");
      await page.screenshot({ path: testInfo.outputPath(`security-${locale}-${width}.png`), fullPage: true });
      await contact.click();
      await expect(page).toHaveURL(/\/contact$/);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      expect(errors).toEqual([]);
    });
  }
}

test("security content remains visible with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/security");
  const root = page.locator("[data-security-page]");
  await expect(root.locator("h2")).toHaveCount(5);
  for (const glow of await root.locator('[class*="diagramGlow"]').all()) {
    await expect(glow).toHaveCSS("animation-name", "none");
  }
  for (const heading of await root.locator("h2").all()) {
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeVisible();
  }
});
