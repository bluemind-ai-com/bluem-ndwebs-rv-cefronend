import { expect, test } from "@playwright/test";

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [307, 390, 768, 1363]) {
    test(`Services content stays centered: ${locale} ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(lang => {
        localStorage.setItem("bluemind-language", lang);
        localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: "2026-12-02" }));
      }, locale);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/services");
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      const root = page.locator("#services-reveal-root");
      const bounds = (await root.boundingBox())!;
      expect(bounds.width).toBeLessThanOrEqual(760);
      expect(Math.abs(bounds.x + bounds.width / 2 - width / 2)).toBeLessThan(2);
      const intro = root.locator("[data-services-entry]");
      await expect(root.locator("section")).toHaveCount(7);
      await expect(intro.locator("p")).toHaveCount(1);
      for (const element of await root.locator("h1, h2, [data-services-description] p, li, a[href='/ask-ai']").all()) {
        await expect(element).toHaveCSS("text-align", "center");
        await expect(element).toHaveCSS("direction", locale === "ar" ? "rtl" : "ltr");
        const box = (await element.boundingBox())!;
        expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
        expect(box.width).toBeLessThanOrEqual(760);
        expect(await element.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
      const heading = (await intro.locator("h1").boundingBox())!;
      const description = (await intro.locator("p").boundingBox())!;
      const button = intro.locator("a[href='/ask-ai']");
      const action = (await button.boundingBox())!;
      expect(description.y - heading.y - heading.height).toBeGreaterThanOrEqual(14);
      expect(action.y - description.y - description.height).toBeGreaterThanOrEqual(21);
      await expect(button).toHaveCSS("color", "rgb(255, 255, 255)");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`services-${locale}-${width}.png`), fullPage: true });
      await button.click();
      await expect(page).toHaveURL(/\/ask-ai$/);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      expect(errors).toEqual([]);
    });
  }
}
