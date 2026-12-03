import { expect, test } from '@playwright/test';

test('footer canvas continues blue without a new spacer; chat remains independent', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('bluemind-cookie-consent', JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: new Date().toISOString() })));
  for (const path of ['/', '/about', '/services', '/security', '/how-we-work']) {
    await page.goto(path);
    await expect(page.locator('[data-site-footer]')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(23, 74, 135)');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(23, 74, 135)');
    await expect(page.locator('body')).toHaveCSS('background-image', 'none');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#174a87');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
    await expect(page.locator('[data-site-footer] footer')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    const gap = await page.locator('[data-site-footer]').evaluate(el => document.documentElement.scrollHeight - el.getBoundingClientRect().bottom - scrollY);
    expect(Math.abs(gap)).toBeLessThan(2);
    await page.screenshot({ path: info.outputPath(`footer-${path.replaceAll('/', '') || 'home'}.png`) });
  }
  await page.goto('/ask-ai');
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(51, 96, 149)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#336095');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  await page.goBack();
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(23, 74, 135)');
});
