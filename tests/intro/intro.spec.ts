import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { INTRO_CARDS, INTRO_PROMPT, INTRO_STORAGE_KEY, INTRO_TIMING as T } from "../../components/brand-intro/intro-config";
import { cardFrame, introLayout, logoFrame, orbitPoint } from "../../components/brand-intro/intro-motion";

const sizes = [[307, 680], [375, 812], [390, 844], [430, 932], [768, 1024], [1440, 900], [844, 390]];
const dialog = (page: Page) => page.getByRole("dialog", { name: "BlueMind introduction" });

async function start(page: Page) {
  const startTime = new Date("2026-12-02T12:00:00Z");
  await page.clock.install({ time: startTime });
  await page.clock.pauseAt(startTime);
  await page.goto("/");
  await expect.poll(async () => {
    await page.clock.runFor(16);
    return dialog(page).getAttribute("data-phase");
  }).toBe("chat");
}

test("release assets: all original PNG files are present", () => {
  const missing = INTRO_CARDS.filter(({ file }) => !existsSync(`public/images/intro/${file}`)).map(({ file }) => file);
  expect(missing, "Do not deploy until the original attachments are supplied and visually reviewed.").toEqual([]);
  for (const card of INTRO_CARDS) {
    const bytes = readFileSync(`public/images/intro/${card.file}`);
    expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(bytes.readUInt32BE(16) / bytes.readUInt32BE(20)).toBeCloseTo(card.ratio, 5);
  }
});

test("continuous cafe emergence, two clockwise orbits, bounded cards and exact logo target", () => {
  for (const [width, height] of sizes) {
    const input = { x: 16, y: height / 2, width: width - 32, height: 124 };
    const target = { x: 20, y: 12, width: 52, height: 52 };
    const l = introLayout(width, height, input, target, target);
    const first = cardFrame(0, T.send, l);
    expect(first).toMatchObject({ x: input.x, y: input.y, width: input.width, reveal: 0 });
    expect(cardFrame(0, T.send + 160, l).reveal).toBeGreaterThan(0);
    for (let i = 1; i < 5; i++) {
      expect(cardFrame(i, T.send + 179, l).opacity).toBe(0);
      const start = T.send + 180 + (i - 1) * 90;
      expect(cardFrame(i, start, l).opacity).toBe(0);
      expect(cardFrame(i, start + 80, l).opacity).toBeGreaterThan(0);
      const origin = cardFrame(i, start, l);
      const destination = orbitPoint(i, 0, l);
      expect(Math.abs(origin.x + origin.width / 2 - destination.x)).toBeLessThan(l.rx * 0.13);
      expect(Math.abs(origin.y + origin.width / INTRO_CARDS[i].ratio / 2 - destination.y)).toBeLessThanOrEqual(24);
    }
    for (let time = T.send; time < T.orbit; time += 20) {
      for (let i = 1; i < 5; i++) {
        const a = cardFrame(i, time, l);
        for (let j = i + 1; j < 5; j++) {
          const b = cardFrame(j, time, l);
          const overlaps = a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.width / INTRO_CARDS[j].ratio && a.y + a.width / INTRO_CARDS[i].ratio > b.y;
          expect(overlaps, `supporting cards ${i}/${j} at ${time}ms, ${width}px`).toBe(false);
        }
      }
    }
    for (const time of [T.send + 160, 2900, 3300]) {
      const cafe = cardFrame(0, time, l);
      expect(cafe.x + cafe.width / 2).toBeCloseTo(l.cx, 5);
    }
    const before = cardFrame(0, T.orbit - 0.01, l);
    const after = cardFrame(0, T.orbit, l);
    expect(Math.abs(before.x - after.x) + Math.abs(before.y - after.y)).toBeLessThan(0.1);
    let turns = 0;
    let previousAngle = -Math.PI / 2;
    for (let time = T.orbit; time <= T.converge; time += 5) {
      for (let i = 0; i < 5; i++) {
        const f = cardFrame(i, time, l);
        assert(f.x >= 0 && f.y >= 0);
        assert(f.x + f.width <= width);
        assert(f.y + f.width / INTRO_CARDS[i].ratio <= height);
        if (i === 0) {
          const angle = Math.atan2((f.y + f.width / INTRO_CARDS[i].ratio / 2 - l.cy) / l.ry, (f.x + f.width / 2 - l.cx) / l.rx);
          let delta = angle - previousAngle;
          if (delta < -Math.PI) delta += Math.PI * 2;
          assert(delta >= -0.00001);
          turns += delta / (Math.PI * 2);
          previousAngle = angle;
        }
      }
    }
    expect(turns).toBeCloseTo(2, 3);
    expect(orbitPoint(0, 0, l).x).toBeCloseTo(l.cx);
    expect(logoFrame(T.end, l)).toEqual(target);
  }
});

for (const [width, height] of sizes) {
  test(`intro layout and header handoff at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await start(page);
    await page.clock.runFor(1850);
    await expect(dialog(page)).toContainText(INTRO_PROMPT);
    await page.clock.runFor(750);
    await expect(dialog(page)).toHaveAttribute("data-phase", "emerge");
    await page.screenshot({ path: `test-results/intro/emergence-${width}.png` });
    await page.clock.runFor(300);
    await page.screenshot({ path: `test-results/intro/stagger-${width}.png` });
    await page.clock.runFor(1000);
    await expect(dialog(page)).toHaveAttribute("data-phase", "orbit");
    await expect(page.locator("[data-intro-card]")).toHaveCount(5);
    for (const image of await page.locator("[data-intro-card] img").all()) {
      expect(await image.evaluate((node) => (node as HTMLImageElement).complete && (node as HTMLImageElement).naturalWidth > 0)).toBe(true);
    }
    for (const card of await page.locator("[data-intro-card]").all()) {
      const bounds = await card.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height + 1);
    }
    await page.screenshot({ path: `test-results/intro/orbit-${width}.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (let sample = 0; sample < 20; sample++) {
      const clear = await page.evaluate(() => {
        const caption = document.querySelector('[class*="caption"]')!.getBoundingClientRect();
        return Array.from(document.querySelectorAll<HTMLElement>("[data-intro-card]")).every((card) => {
          const box = card.getBoundingClientRect();
          const matrix = new DOMMatrix(getComputedStyle(card).transform);
          return matrix.a === 1 && matrix.b === 0 && matrix.c === 0 && matrix.d === 1 &&
            (box.right <= caption.left || box.left >= caption.right || box.bottom <= caption.top || box.top >= caption.bottom);
        });
      });
      expect(clear, "upright cards must leave the two-line caption clear").toBe(true);
      await page.clock.runFor(150);
    }
    await page.clock.runFor(1400);
    await expect(dialog(page)).toHaveAttribute("data-phase", "hold");
    await page.screenshot({ path: `test-results/intro/logo-${width}.png` });
    await page.clock.runFor(600);
    await expect(dialog(page)).toHaveAttribute("data-phase", "handoff");
    const skip = page.locator('button[aria-label="Skip introduction"]');
    await expect(skip).toBeHidden();
    await expect(skip).toBeDisabled();
    await page.keyboard.press("Tab");
    await expect(dialog(page)).toBeFocused();
    await page.screenshot({ path: `test-results/intro/handoff-${width}.png` });
    await page.clock.runFor(1580);
    const landing = await page.locator("[data-intro-logo]").boundingBox();
    const target = await page.locator("header [data-bluemind-logo]").boundingBox();
    expect(Math.abs(landing!.x - target!.x)).toBeLessThan(2);
    expect(Math.abs(landing!.y - target!.y)).toBeLessThan(2);
    expect(Math.abs(landing!.width - target!.width)).toBeLessThan(2);
    await page.clock.runFor(100);
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator("header [data-bluemind-logo]")).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
    expect(await page.evaluate(() => Array.from(document.body.children).some((node) => node instanceof HTMLElement && node.inert))).toBe(false);
    expect(errors).toEqual([]);
    await page.reload();
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    expect(await page.evaluate((key) => sessionStorage.getItem(key), INTRO_STORAGE_KEY)).toBe("complete");
  });
}

test("Skip and Escape restore the homepage and focus", async ({ page }) => {
  await start(page);
  await expect(page.getByRole("button", { name: "Skip introduction" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Skip introduction" })).toBeFocused();
  await page.clock.runFor(2900);
  await page.getByRole("button", { name: "Skip introduction" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.evaluate((key) => sessionStorage.removeItem(key), INTRO_STORAGE_KEY);
  await page.reload();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
});

test("logo follows the measured header target during handoff", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page);
  await page.clock.runFor(9200);
  // A late header position change must not leave the flying logo at a stale target.
  await page.locator("header [data-bluemind-logo]").evaluate((node) => {
    (node as HTMLElement).style.transform = "translate(18px, 6px) scale(0.9)";
  });
  await page.clock.runFor(1250);
  const landing = await page.locator("[data-intro-logo]").boundingBox();
  const target = await page.locator("header [data-bluemind-logo]").boundingBox();
  for (const key of ["x", "y", "width", "height"] as const) expect(Math.abs(landing![key] - target![key])).toBeLessThan(2);
  await page.clock.runFor(100);
  await expect(dialog(page)).toHaveCount(0);
});

test("reduced motion goes directly to the homepage", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
});

test("missing image fails open without trapping focus or scrolling", async ({ page }) => {
  await page.route("**/images/intro/*.png", (route) => route.abort());
  await page.goto("/");
  await expect.poll(() => page.evaluate((key) => sessionStorage.getItem(key), INTRO_STORAGE_KEY)).toBe("complete");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("header [data-bluemind-logo]")).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
});
