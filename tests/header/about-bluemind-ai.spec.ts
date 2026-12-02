import { expect, test } from "@playwright/test";
import { learnMoreCopy } from "../../app/about-bluemind-ai/copy";

const description = learnMoreCopy.en.intro;

for (const width of [307, 375, 390, 430, 768, 1024, 1363]) {
  test(`Learn more structure, artwork and homepage return at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem("bluemind-language", "en");
      localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: "2026-12-02" }));
    });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/about-bluemind-ai");
    const article = page.getByRole("article");
    const back = article.getByRole("link", { name: "Back to homepage" });
    const heading = article.getByRole("heading", { level: 1, name: "BlueMind AI", exact: true });
    const subtitle = article.getByText("Plan your website with BlueMind AI.", { exact: true });
    const artwork = article.getByRole("img");
    const paragraph = article.getByText(description, { exact: true });
    await expect(heading).toBeVisible();
    await expect(article).not.toContainText("Hello");
    await expect(article).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator("header[data-scrolled]")).toHaveCount(1);
    await expect(page.locator("footer")).toHaveCount(1);
    await expect(back).toHaveAttribute("href", "/");
    await expect(artwork).toHaveCSS("aspect-ratio", "16 / 9");
    await expect(artwork).toHaveCSS("background-image", /linear-gradient/);
    await paragraph.scrollIntoViewIfNeeded();
    await expect(paragraph).toHaveCSS("opacity", "1");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(1200);
    let bottom = 0;
    for (const element of [back, heading, subtitle, artwork, paragraph]) {
      const bounds = (await element.boundingBox())!;
      expect(bounds.y).toBeGreaterThanOrEqual(bottom);
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
      bottom = bounds.y + bounds.height;
    }
    for (const text of await artwork.locator("span").all()) {
      expect(await text.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`learn-more-${width}.png`), fullPage: true });
    await back.click();
    await expect(page).toHaveURL(/\/$/);
    await page.goBack();
    await expect(heading).toBeVisible();
    await page.reload();
    await expect(paragraph).toBeVisible();
    expect(errors).toEqual([]);
  });
}
