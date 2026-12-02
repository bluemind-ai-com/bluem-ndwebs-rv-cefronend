import { expect, test } from "@playwright/test";
import { faqCopy } from "../../components/faq/faq-copy";

const removedQuestions = {
  en: "How much does it cost to design a website?",
  ar: "قديش بيكلّف تصميم موقع؟",
  sv: "Vad kostar det att designa en webbplats?",
};

for (const locale of ["en", "ar", "sv"] as const) {
  for (const width of [390, 1363]) {
    test(`FAQ content and interactions in ${locale} at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(language => {
        localStorage.setItem("bluemind-language", language);
        sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
      }, locale);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));

      for (const route of ["/", "/faq"]) {
        await page.goto(route, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        const faq = page.locator("[data-faq-list]");
        const items = route === "/" ? faqCopy[locale].items.slice(0, 3) : faqCopy[locale].items;
        expect(items).toHaveLength(route === "/" ? 3 : 10);
        await expect(faq.locator("summary")).toHaveText(items.map(item => item.question));
        await expect(page.getByText(removedQuestions[locale], { exact: true })).toHaveCount(0);
        await expect(faq).not.toContainText(/5[ ,]000|9[ ,]000|15[ ,]000/);
        await expect(faq).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");

        for (let index = 0; index < items.length; index++) {
          const item = faq.locator("details").nth(index);
          await item.locator("summary").click();
          await expect(item).toHaveAttribute("open", "");
          await expect(item.locator("p")).toBeVisible();
          await expect(item.locator("p")).toHaveText(items[index].answer);
          await item.locator("summary").click();
          await expect(item).not.toHaveAttribute("open");
          await expect(item.locator("p")).toBeHidden();
        }

        if (route === "/") {
          const section = (await page.locator("[data-home-faq]").boundingBox())!;
          const heading = (await faq.locator("h2").boundingBox())!;
          expect(heading.y - section.y).toBeCloseTo(32, 0);
          await page.locator("[data-home-faq]").screenshot({ path: testInfo.outputPath(`faq-${locale}-${width}.png`) });
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
      expect(errors).toEqual([]);
    });
  }
}
