import { expect, test } from "@playwright/test";
import { aboutCopy } from "../../app/about/about-copy";

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [390, 768, 1363]) {
    test(`About next step is a text link: ${locale} ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(locale => localStorage.setItem("bluemind-language", locale), locale);
      await page.goto("/about");
      const link = page.locator(".about-page").getByRole("link", { name: aboutCopy[locale].link, exact: true });
      await expect(link).toBeVisible();
      await link.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await expect(link).toHaveAttribute("href", "/how-we-work");
      await expect(link).toHaveCSS("font-size", "18px");
      await expect(link).toHaveCSS("text-decoration-line", "none");
      const before = (await link.boundingBox())!;
      const plain = async () => {
        await expect(link).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(link).toHaveCSS("border-top-width", "0px");
        await expect(link).toHaveCSS("box-shadow", "none");
        await expect(link).toHaveCSS("cursor", "pointer");
        const after = (await link.boundingBox())!;
        expect(after.width).toBeCloseTo(before.width, 1);
        expect(after.height).toBeCloseTo(before.height, 1);
        expect(after.x).toBeCloseTo(before.x, 1);
      };
      await plain();
      await link.hover();
      await expect(link).toHaveCSS("text-decoration-line", "underline");
      await expect(link).toHaveCSS("text-decoration-thickness", "1px");
      await plain();
      await page.mouse.move(0, 0);
      await expect(link).toHaveCSS("text-decoration-line", "none");
      await link.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS("text-decoration-line", "underline");
      await expect(link).toHaveCSS("outline-style", "none");
      await plain();
      if (locale === "en" && width === 1363) await page.screenshot({ path: testInfo.outputPath("about-link-focused.png") });
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/how-we-work$/);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
    });
  }
}
