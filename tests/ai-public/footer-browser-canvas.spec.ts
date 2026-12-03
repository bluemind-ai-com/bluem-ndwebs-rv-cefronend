import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

const blue = 'rgb(23, 74, 135)';
const routes = ['/', '/about', '/services', '/security', '/templates', '/templates/morrow', '/how-we-work', '/contact', '/faq', '/quote', '/care', '/about-bluemind-ai', '/privacy', '/cookies', '/security-policy', '/reviews', '/our-work'];
const pageErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('bluemind-language', 'en');
    localStorage.setItem('bluemind-cookie-consent', JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() }));
  });
});

test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page), 'No browser runtime errors').toEqual([]);
});

async function checkBottom(page: Page) {
  await expect(page.locator('[data-site-footer]')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('html')).toHaveCSS('background-color', blue);
  await expect(page.locator('body')).toHaveCSS('background-color', blue);
  await expect(page.locator('body')).toHaveCSS('background-image', 'none');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#174a87');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  await expect(page.locator('[data-site-footer] footer')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const layout = await page.locator('[data-site-footer]').evaluate(el => ({
    gap: document.documentElement.scrollHeight - el.getBoundingClientRect().bottom - scrollY,
    overflow: document.documentElement.scrollWidth - innerWidth,
  }));
  expect(Math.abs(layout.gap)).toBeLessThan(2);
  expect(layout.overflow).toBeLessThanOrEqual(0);
  await expect.poll(async () => {
    // Let route scroll restoration settle before sampling the actual footer.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const index = ((info.height - 1) * info.width + Math.floor(info.width / 2)) * info.channels;
    return Math.max(...[23, 74, 135].map((value, channel) => Math.abs(data[index + channel] - value)));
  }, { message: 'The painted bottom edge matches the solid browser canvas' }).toBeLessThanOrEqual(3);
  // Scrolling brings footer links into view and starts Next.js prefetches.
  await page.waitForLoadState('networkidle');
}

for (const width of [360, 390, 430]) {
  test(`blue footer canvas survives refresh and viewport changes at ${width}px`, async ({ page, browserName }, info) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 844 });
    if (browserName === 'chromium') {
      const session = await page.context().newCDPSession(page);
      // Real env() values, not a simulation of native Safari toolbar rendering.
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 54, bottom: 34, left: 0, right: 0 } });
    }
    for (const path of ['/', '/about', '/security', '/templates']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await checkBottom(page);
      await page.reload();
      await page.waitForLoadState('networkidle');
      for (const height of [720, 844]) {
        await page.setViewportSize({ width, height });
        await checkBottom(page);
      }
      await page.screenshot({ path: info.outputPath(`footer-${path.slice(1) || 'home'}-${width}.png`) });
    }
  });
}

test('all footer routes share the canvas; client navigation restores the AI exception', async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of routes) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await checkBottom(page);
  }
  await page.locator('button[aria-controls="header-navigation"]').click();
  await page.locator('#header-navigation a[href="/ask-ai"]').first().click();
  await expect(page).toHaveURL(/\/ask-ai$/);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(51, 96, 149)');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(51, 96, 149)');
  await expect(page.locator('.ai-ambient')).toHaveCSS('background-image', 'none');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#336095');
  await page.getByRole('button', { name: 'Open sidebar', exact: true }).click();
  await page.locator('#ai-chat-history a[href="/about"]').click();
  await expect(page).toHaveURL(/\/about$/);
  await page.waitForLoadState('networkidle');
  await checkBottom(page);
});

test('moving the background layer preserves footer dimensions, spacing and gradient', async ({ page }) => {
  for (const width of [390, 768, 1363]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    await checkBottom(page);
    const measure = () => page.locator('[data-site-footer]').evaluate(el => ({
      height: document.documentElement.scrollHeight,
      footerHeight: el.getBoundingClientRect().height,
      padding: getComputedStyle(el).padding,
      card: el.querySelector('footer')!.getBoundingClientRect().toJSON(),
    }));
    const current = await measure();
    const currentPixels = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
    // Reproduce the old painting layers, without changing layout or content.
    const previous = await page.addStyleTag({ content: `
      body:has(.site-ambient-shell:not(.ai-ambient)) {
        background-color: #fff;
        background-image: var(--site-bottom-ambient-gradient);
      }
      .site-ambient-shell:not(.ai-ambient) { background: transparent; }
    ` });
    expect(await measure()).toEqual(current);
    const previousPixels = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
    let changed = 0;
    for (let i = 0; i < currentPixels.length; i++) if (Math.abs(currentPixels[i] - previousPixels[i]) > 3) changed++;
    expect(changed / currentPixels.length).toBeLessThan(0.001);
    await previous.evaluate(el => el.parentNode?.removeChild(el));
    await checkBottom(page);
  }
});
