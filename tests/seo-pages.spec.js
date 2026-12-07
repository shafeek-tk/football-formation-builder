import { test, expect } from '@playwright/test';
import { BASE } from './helpers.js';

test('homepage links to every format builder and the futsal guides', async ({ page }) => {
  await page.goto(`${BASE}/index.html`);
  const links = page.locator('.info-section .format-links a');
  await expect(links).toHaveCount(8);
  for (const href of ['index.html', '10s.html', '9s.html', '8s.html', '7s.html', '6s.html', '5s.html', 'futsal.html']) {
    await expect(page.locator(`.info-section .format-links a[href="${href}"]`)).toHaveCount(1);
  }
  await expect(page.locator('.info-section a[href="formations/futsal-positions.html"]')).toHaveCount(1);
});

test('futsal positions guide explains every position and links to the futsal builder', async ({ page, request }) => {
  await page.goto(`${BASE}/formations/futsal-positions.html`);
  await expect(page).toHaveTitle(/Futsal Positions/);
  await expect(page.locator('h1')).toHaveText('Futsal Positions Explained');
  for (const role of ['Goleiro', 'Fixo', 'Ala', 'Pivô']) {
    await expect(page.locator('.guide-text h2', { hasText: role }).first()).toBeVisible();
  }
  await expect(page.locator('.guide-court')).toBeVisible();
  await expect(page.locator('a[href="../futsal.html"]').first()).toBeVisible();
  const sitemap = await (await request.get(`${BASE}/sitemap.xml`)).text();
  expect(sitemap).toContain('formations/futsal-positions.html');
  await page.goto(`${BASE}/futsal.html`);
  await expect(page.locator('.info-section a[href="formations/futsal-positions.html"]')).toHaveCount(1);
});

test('futsal formations guide answers "best futsal formation"', async ({ page }) => {
  await page.goto(`${BASE}/formations/futsal.html`);
  await expect(page).toHaveTitle(/Best Futsal Formation/);
  await expect(page.locator('h2', { hasText: 'What is the best futsal formation?' })).toBeVisible();
  await expect(page.locator('.guide-related a[href="futsal-positions.html"]')).toBeVisible();
});
