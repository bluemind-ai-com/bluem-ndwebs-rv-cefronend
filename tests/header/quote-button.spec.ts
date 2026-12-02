import { expect, test } from "@playwright/test";

const labels = {
  en: "Get a price",
  ar: "\u0627\u0639\u0631\u0641 \u0633\u0639\u0631 \u0645\u0648\u0642\u0639\u0643",
  sv: "F\u00e5 ett pris",
};

for (const width of [390, 768, 1440]) {
  for (const [locale, label] of Object.entries(labels)) {
    test(`homepage quote button in ${locale} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((language) => {
        localStorage.setItem("bluemind-language", language);
        sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
      }, locale);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/");
      const button = page.locator('[data-hero] a[href="/quote"]');
      await expect(button).toHaveCount(1);
      await expect(button).toBeVisible();
      await expect(button).toContainText(label);
      await expect(page.locator('[data-hero]')).not.toContainText("Get Started");
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await button.click();
      await expect(page).toHaveURL(/\/quote\/?$/);
      await expect(page.locator("main")).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
}
