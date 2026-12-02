import { expect, test } from "@playwright/test";

for (const width of [390, 768, 1363, 1920]) {
  test(`homepage shares About Us bottom glow at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      localStorage.setItem("bluemind-language", "en");
      sessionStorage.setItem("bluemind:brand-intro:v2", "complete");
    });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const captures = [];
    for (const route of ["/about", "/"]) {
      await page.goto(route, { waitUntil: "networkidle" });
      const reject = page.getByRole("button", { name: "Reject all", exact: true });
      if (await reject.isVisible()) await reject.click();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect.poll(() => page.evaluate(() => Math.abs(document.documentElement.scrollHeight - innerHeight - scrollY))).toBeLessThan(1);
      const footer = page.locator("[data-site-footer]");
      await expect(footer).toHaveCount(1);
      await expect(footer).toBeVisible();
      await expect(footer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      if (route === "/") {
        await expect(page.locator(".home-page")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(page.locator(".home-content")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      }
      const metrics = await footer.evaluate(element => {
        const body = getComputedStyle(document.body);
        return {
          background: body.backgroundImage,
          size: body.backgroundSize,
          position: body.backgroundPosition,
          emptySpace: document.documentElement.scrollHeight - (element.getBoundingClientRect().bottom + scrollY),
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(Math.abs(metrics.emptySpace)).toBeLessThan(1);
      expect(metrics.overflow).toBe(false);
      const screenshot = await page.screenshot({ path: testInfo.outputPath(`${route === "/" ? "home" : "about"}-${width}.png`) });
      const pixels = await page.evaluate(async data => {
        const image = new Image();
        image.src = data;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        return [1, 50, 150, 300].map(offset => Array.from(ctx.getImageData(1, image.height - offset, 1, 1).data));
      }, `data:image/png;base64,${screenshot.toString("base64")}`);
      captures.push({ metrics, pixels });
    }
    expect(captures[1].metrics.background).toBe(captures[0].metrics.background);
    expect(captures[1].metrics.size).toBe(captures[0].metrics.size);
    expect(captures[1].metrics.position).toBe(captures[0].metrics.position);
    for (let sample = 0; sample < 4; sample++) {
      for (let channel = 0; channel < 3; channel++) {
        // Allow subpixel rasterization and the existing footer shadow at the edge.
        expect(Math.abs(captures[1].pixels[sample][channel] - captures[0].pixels[sample][channel])).toBeLessThanOrEqual(4);
      }
    }
    const [red, green, blue] = captures[1].pixels[0];
    expect(red).toBeLessThan(40);
    expect(green).toBeGreaterThan(60);
    expect(blue).toBeGreaterThan(120);
    expect(blue).toBeLessThan(155);
    expect(errors).toEqual([]);
  });
}
