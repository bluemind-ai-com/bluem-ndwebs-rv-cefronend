import { expect, test, type Page } from "@playwright/test";
import { chatCopy } from "../../app/ask-ai/chat-copy";

const root = (page: Page) => page.locator('[data-public-chat="true"]');
const panel = (page: Page) => page.locator('[class*="chatPanel"]');
const scrim = (page: Page) => page.locator('[class*="menuScrim"]');
const menu = (page: Page) => page.locator('#ai-chat-history');
async function setup(page: Page, width = 390) {
  await page.setViewportSize({ width, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('bluemind-language', 'en');
    localStorage.setItem('bluemind-cookie-consent', JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  });
  await page.route('**/api/ai/conversations', route => route.fulfill({ json: { conversations: Array.from({ length: 20 }, (_, i) => ({ id: String(i).padStart(24, 'a'), title: `Website project ${i + 1}` })) } }));
  await page.goto('/ask-ai');
  await expect(root(page)).toHaveAttribute('data-ui-ready', 'true');
}
async function open(page: Page) {
  await page.getByRole('button', { name: chatCopy.en.openSidebar, exact: true }).click();
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'open');
}
async function x(page: Page) { return panel(page).evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41); }

for (const width of [360, 390, 430]) test(`front panel preserves width, draft, focus and closes safely ${width}`, async ({ page }, info) => {
  await setup(page, width);
  await page.locator('textarea').fill('My draft for BlueMind AI');
  const before = await panel(page).boundingBox();
  await open(page);
  expect((await panel(page).boundingBox())!.width).toBe(before!.width);
  expect(await x(page)).toBeCloseTo(width * .8, 0);
  await expect(panel(page)).toHaveCSS('border-top-left-radius', '32px');
  await expect(scrim(page)).toHaveCSS('opacity', '0.2');
  await expect(scrim(page)).toHaveCSS('border-radius', '0px');
  await page.mouse.move(width - 15, 400);
  await expect(scrim(page)).toHaveCSS('background-color', 'rgb(20, 45, 78)');
  await expect(page.locator('[data-chat-main]')).toHaveAttribute('inert', '');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press('Shift+Tab');
  expect(await menu(page).evaluate(el => el.contains(document.activeElement))).toBe(true);
  await page.screenshot({ path: info.outputPath('mobile-menu.png') });
  await page.mouse.click(width - 15, 400);
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
  await expect(page.locator('textarea')).toHaveValue('My draft for BlueMind AI');
  await expect(page.getByRole('button', { name: chatCopy.en.openSidebar, exact: true })).toBeFocused();
  await open(page);
  await page.keyboard.press('Escape');
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
  await open(page);
  await menu(page).getByRole('button', { name: chatCopy.en.closeSidebar, exact: true }).click();
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
});

test('interactive partial/full drag, cancellation, long menu and viewport changes', async ({ page }) => {
  await setup(page);
  await open(page);
  await menu(page).locator('[class*="historySections"]').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect(menu(page).locator('a[href="/security"]')).toBeInViewport();
  await page.mouse.move(370, 400);
  await page.mouse.down();
  await page.mouse.move(335, 400, { steps: 8 });
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'dragging');
  expect(await x(page)).toBeCloseTo(277, 0);
  await page.waitForTimeout(160);
  await page.mouse.up();
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'open');
  await page.mouse.move(370, 400);
  await page.mouse.down();
  await page.mouse.move(200, 400, { steps: 12 });
  expect(await x(page)).toBeLessThan(160);
  await page.mouse.up();
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
  await open(page);
  await page.mouse.move(370, 400);
  await page.mouse.down();
  await page.mouse.move(330, 400, { steps: 4 });
  await scrim(page).dispatchEvent('pointercancel');
  await page.mouse.up();
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'open');
  await page.setViewportSize({ width: 430, height: 390 });
  await expect.poll(() => x(page)).toBeCloseTo(344, 0);
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
  await expect(menu(page)).not.toBeVisible();
  await expect(page.locator('#ai-chat-sidebar')).toBeVisible();
});

test('rapid close during opening and reduced motion do not leave partial states', async ({ page }) => {
  await setup(page);
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: chatCopy.en.openSidebar, exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
  }
  await open(page);
  await page.mouse.click(375, 400);
  await page.mouse.click(375, 400);
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'open');
  await page.keyboard.press('Escape');
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await expect(panel(page)).toHaveCSS('transition-duration', '0s');
  await page.keyboard.press('Escape');
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
});

test('mobile Enter and IME preserve newlines; send is single and Stop is explicit', async ({ page }) => {
  await setup(page);
  let requests = 0;
  await page.route('**/api/ai/chat', async route => { requests++; await new Promise(resolve => setTimeout(resolve, 3000)); await route.fulfill({ contentType: 'application/x-ndjson', body: '{"type":"done"}\n' }).catch(() => {}); });
  const input = page.locator('textarea');
  await input.fill('My website');
  await input.press('Enter');
  await expect(input).toHaveValue('My website\n');
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true, keyCode: 229 });
  expect(requests).toBe(0);
  await input.fill(Array(20).fill('Website planning').join('\n'));
  expect((await input.boundingBox())!.height).toBeLessThanOrEqual(154);
  await input.fill('Keep this question');
  await page.getByRole('button', { name: chatCopy.en.sendMessage, exact: true }).click();
  await expect(page.getByRole('button', { name: chatCopy.en.stopResponse, exact: true })).toBeVisible();
  await expect.poll(() => requests).toBe(1);
  await input.fill('My next draft');
  await page.getByRole('button', { name: chatCopy.en.stopResponse, exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: chatCopy.en.errors.stopped })).toBeVisible();
  await expect(input).toHaveValue('My next draft');
});

test('menu preserves attachments and draft while viewport height changes', async ({ page }) => {
  await setup(page);
  await page.getByLabel(chatCopy.en.addImage, { exact: true }).setInputFiles('tests/ai-public/fixtures/sample.png');
  await page.locator('textarea').fill('Draft with an image');
  await open(page);
  await page.evaluate(() => {
    Object.defineProperty(visualViewport!, 'height', { configurable: true, value: 390 });
    visualViewport!.dispatchEvent(new Event('resize'));
  });
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'open');
  expect(await x(page)).toBeCloseTo(312, 0);
  await page.keyboard.press('Escape');
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
  await expect(page.locator('textarea')).toHaveValue('Draft with an image');
  await expect(page.getByLabel('Selected attachments').getByRole('img')).toHaveCount(1);
  expect(await page.locator('textarea').evaluate(el => el === document.activeElement)).toBe(false);
  await page.evaluate(() => {
    Object.defineProperty(visualViewport!, 'height', { configurable: true, value: 844 });
    visualViewport!.dispatchEvent(new Event('resize'));
  });
  await expect(root(page)).toHaveAttribute('data-mobile-menu', 'closed');
});
