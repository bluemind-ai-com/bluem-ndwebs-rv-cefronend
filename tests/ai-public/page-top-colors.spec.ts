import { expect, test, type Page } from "@playwright/test";

const routes = [
  { path: "/", name: "home", color: "#ffffff", rgb: "rgb(255, 255, 255)" },
  { path: "/security", name: "security", color: "#174a87", rgb: "rgb(23, 74, 135)" },
  { path: "/templates", name: "templates", color: "#174a87", rgb: "rgb(23, 74, 135)" },
  { path: "/ask-ai", name: "ai", color: "#d9ecfb", rgb: "rgb(217, 236, 251)" },
];

async function checkColor(page: Page, path: string) {
  const route = routes.find(route => route.path === path)!;
  await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/" : path}$`));
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", route.color);
  await expect(page.locator("html")).toHaveCSS("background-color", route.rgb);
  await expect(page.locator("body")).toHaveCSS("background-color", route.rgb);
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).toContain("viewport-fit=cover");
  expect(viewport).not.toContain("user-scalable=no");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bluemind-language", "en");
    localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  });
});

for (const width of [360, 390, 430]) test(`route top colors on direct load and refresh ${width}`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 844 });
  for (const route of routes) {
    await page.goto(route.path);
    await checkColor(page, route.path);
    await page.reload();
    await checkColor(page, route.path);
    await page.screenshot({ path: info.outputPath(`${route.name}.png`) });
    const wash = await page.locator(".site-ambient-shell").evaluate(el => getComputedStyle(el, "::before").backgroundImage);
    if (route.name === "security" || route.name === "templates") {
      expect(wash).toBe("linear-gradient(rgb(23, 74, 135) 0%, rgb(47, 143, 205) 24%, rgb(121, 197, 255) 52%, rgb(217, 236, 251) 78%, rgb(255, 255, 255) 100%)");
    }
    if (route.name === "ai") {
      expect(wash).toContain("rgb(217, 236, 251) 0%");
      await expect(page.locator('[data-public-chat="true"]')).toHaveAttribute("data-ui-ready", "true");
      expect(await page.locator('[class*="chatPanel"]').evaluate(el => getComputedStyle(el).backgroundImage)).toContain(wash);
    } else {
      expect(await page.locator(".site-ambient-shell").evaluate(el => getComputedStyle(el).backgroundImage)).toContain("rgb(23, 74, 135) 0%");
    }
  }
});

test("route colors follow menus, browser back and forward without stale canvas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/security");
  await checkColor(page, "/security");
  // Sample every rendered frame, not only after the transition has completed.
  await page.evaluate(() => {
    const errors: string[] = [];
    (window as unknown as { canvasErrors: string[] }).canvasErrors = errors;
    function sample() {
      const shell = document.querySelector(".site-ambient-shell");
      const menuOpen = shell?.querySelector('[data-public-chat="true"][data-mobile-layout="true"]:not([data-mobile-menu="closed"])');
      const siteMenuOpen = matchMedia('(max-width: 767px)').matches && document.querySelector('[data-site-menu][data-active="true"]');
      const expected = siteMenuOpen ? "rgb(249, 250, 251)" : menuOpen ? "rgb(247, 248, 250)" : shell?.classList.contains("ai-ambient") ? "rgb(217, 236, 251)" : shell?.classList.contains("blue-top-ambient") ? "rgb(23, 74, 135)" : "rgb(255, 255, 255)";
      if (shell && getComputedStyle(document.documentElement).backgroundColor !== expected) errors.push(location.pathname);
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  for (const path of ["/", "/templates", "/ask-ai", "/"]) {
    if (new URL(page.url()).pathname === "/ask-ai") {
      await page.locator('[class*="topbar"] button').click();
      await page.locator('#ai-chat-history a[href="/"]').click();
    } else {
      await page.locator("[data-site-menu-trigger]").click();
      await page.locator(`#mobile-site-navigation nav a[href="${path}"]`).click();
    }
    await checkColor(page, path);
  }
  for (const path of ["/ask-ai", "/templates", "/", "/security"]) {
    await page.goBack();
    await checkColor(page, path);
  }
  for (const path of ["/", "/templates", "/ask-ai", "/"]) {
    await page.goForward();
    await checkColor(page, path);
  }
  expect(await page.evaluate(() => (window as unknown as { canvasErrors: string[] }).canvasErrors)).toEqual([]);
});

test("route colors are present before hydration", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    for (const route of routes) {
      await page.goto(`${baseURL}${route.path}`);
      await checkColor(page, route.path);
    }
  } finally { await context.close(); }
});

test("AI conversation retains the same light top wash and transparent header", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = "aaaaaaaaaaaaaaaaaaaaaaaa";
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [] } }));
  await page.route(`**/api/ai/conversations/${id}`, route => route.fulfill({ json: { conversation: { id, title: "Background check", messages: [
    { role: "user", content: "Help me plan a website." },
    { role: "assistant", content: "What kind of business is it for?" },
  ] } } }));
  await page.goto(`/ask-ai?conversation=${id}`);
  const root = page.locator('[data-public-chat="true"]');
  await expect(root).toHaveAttribute("data-welcome", "false");
  await expect(root).toHaveAttribute("data-ui-ready", "true");
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(217, 236, 251)");
  const panel = page.locator('[class*="chatPanel"]');
  expect(await panel.evaluate(el => getComputedStyle(el).backgroundImage)).toContain("rgb(217, 236, 251) 0%");
  await expect(page.locator('[class*="topbar"]')).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const box = await page.locator('[class*="topbar"]').boundingBox();
  await page.locator("textarea").fill("Draft kept while checking the background");
  await page.locator('[class*="topbar"] button').click();
  await expect(root).toHaveAttribute("data-mobile-menu", "open");
  await page.keyboard.press("Escape");
  await expect(root).toHaveAttribute("data-mobile-menu", "closed");
  expect(await page.locator('[class*="topbar"]').boundingBox()).toEqual(box);
  await expect(page.locator("textarea")).toHaveValue("Draft kept while checking the background");
});
