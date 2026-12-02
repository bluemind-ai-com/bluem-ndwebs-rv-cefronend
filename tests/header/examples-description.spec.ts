import { expect, test } from "@playwright/test";

const descriptions = {
  en: "We built these examples so you can try them. Choose one to explore.",
  ar: "صمّمنا هالنماذج حتى تقدر تجرّبها. اختَر واحد وشوف كيف بيشتغل.",
  sv: "Vi har byggt de här exemplen så att du kan testa dem. Välj ett och prova.",
};

for (const width of [307, 768, 1440]) {
  for (const [locale, text] of Object.entries(descriptions)) {
    test(`examples description in ${locale} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(language => {
        localStorage.setItem("bluemind-language", language);
        sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
      }, locale);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/");
      const examples = page.locator("[data-demo-examples]");
      const description = examples.locator("[data-demo-description]");
      await expect(description).toHaveText(text);
      await description.scrollIntoViewIfNeeded();
      await expect(description).toBeVisible();
      const heading = (await examples.locator("h3").boundingBox())!;
      const copy = (await description.boundingBox())!;
      const categories = (await examples.locator("[data-demo-categories]").boundingBox())!;
      expect(copy.y).toBeGreaterThanOrEqual(heading.y + heading.height);
      expect(copy.y + copy.height).toBeLessThanOrEqual(categories.y);
      expect(copy.x).toBeGreaterThanOrEqual(0);
      expect(copy.x + copy.width).toBeLessThanOrEqual(width);
      await expect(examples.locator("[data-demo-category]").first()).toBeEnabled();
      expect(errors).toEqual([]);
    });
  }
}
