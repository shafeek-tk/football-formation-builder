import { test, expect } from '@playwright/test';
import { openFresh, BASE } from './helpers.js';

test.describe('Sending futsal players to the futsal page', () => {
  test('5-a-side page offers the futsal court, and stays hidden once dismissed', async ({ page }) => {
    await openFresh(page, '5s.html');
    const nudge = page.locator('.futsal-nudge');
    await expect(nudge).toBeVisible();
    await expect(nudge.locator('a')).toHaveAttribute('href', 'futsal.html');
    await nudge.locator('.futsal-nudge-close').click();
    await expect(nudge).toHaveCount(0);
    await page.reload();
    await page.waitForSelector('.player');
    await expect(page.locator('.futsal-nudge')).toHaveCount(0);
  });

  test('the banner leads to the futsal page', async ({ page }) => {
    await openFresh(page, '5s.html');
    await page.locator('.futsal-nudge-btn').click();
    await expect(page).toHaveURL(/futsal\.html$/);
    await expect(page.locator('body')).toHaveAttribute('data-pitch', 'futsal');
  });

  test('not shown on shared links or on other formats', async ({ page }) => {
    await openFresh(page, '5s.html');
    const hash = await page.evaluate(() => formationBuilder.buildShareUrl().split('#')[1]);
    await page.evaluate(() => localStorage.removeItem('eflFutsalNudge'));
    await page.goto(`${BASE}/5s.html#${hash}`);
    await page.reload();
    await page.waitForSelector('.player');
    await expect(page.locator('.futsal-nudge')).toHaveCount(0);
    await openFresh(page, '6s.html');
    await expect(page.locator('.futsal-nudge')).toHaveCount(0);
  });

  test('5-a-side page leaves futsal searches to the futsal page, and links to it', async ({ page }) => {
    await openFresh(page, '5s.html');
    await expect(page).not.toHaveTitle(/futsal/i);
    await expect(page.locator('h1')).not.toContainText(/futsal/i);
    await expect(page.locator('.info-section a[href="futsal.html"]')).toHaveCount(1);
    await page.goto(`${BASE}/formations/5-a-side.html`);
    await expect(page.locator('.guide-related a[href="futsal.html"]')).toBeVisible();
  });
});

test.describe('Futsal court colour', () => {
  const floor = page => page.evaluate(() => {
    const paint = document.querySelector('#field .court-paint');
    return paint ? paint.getAttribute('fill') : (document.querySelector('#field .court-board') ? 'wood' : null);
  });

  test('wood by default; blue and green can be picked and are remembered', async ({ page }) => {
    await openFresh(page, 'futsal.html');
    expect(await floor(page)).toBe('wood');
    await expect(page.locator('.court-picker button[data-court="wood"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.court-picker button[data-court="blue"]').click();
    expect(await floor(page)).toBe('#2f6fb7');
    await expect(page.locator('.court-picker button[data-court="blue"]')).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await page.waitForSelector('.player');
    expect(await floor(page)).toBe('#2f6fb7');
    await page.locator('.court-picker button[data-court="green"]').click();
    expect(await floor(page)).toBe('#2f8a5b');
  });

  test('a shared link shows the sender\'s court', async ({ page, browser }) => {
    await openFresh(page, 'futsal.html');
    await page.locator('.court-picker button[data-court="blue"]').click();
    const hash = await page.evaluate(() => formationBuilder.buildShareUrl().split('#')[1]);
    const ctx = await browser.newContext();
    const friend = await ctx.newPage();
    await friend.goto(`${BASE}/futsal.html#${hash}`);
    await friend.waitForSelector('.player');
    expect(await floor(friend)).toBe('#2f6fb7');
    // Viewing a friend's court doesn't change your own choice
    expect(await friend.evaluate(() => localStorage.getItem('eflCourt'))).toBeNull();
    await ctx.close();
  });

  test('the saved image uses the chosen court', async ({ page }) => {
    await openFresh(page, 'futsal.html');
    await page.locator('.court-picker button[data-court="green"]').click();
    const rgb = await page.evaluate(async () => {
      const c = await formationBuilder.renderFieldToCanvas(document.getElementById('field'));
      const d = c.getContext('2d').getImageData(Math.round(c.width * 0.3), Math.round(c.height * 0.42), 1, 1).data;
      return [d[0], d[1], d[2]];
    });
    // Green floor (#2f8a5b), allowing for the court lighting
    expect(rgb[1]).toBeGreaterThan(rgb[0] + 40);
    expect(rgb[1]).toBeGreaterThan(rgb[2]);
  });
});

test('5-a-side and futsal players are bigger than on bigger formats', async ({ page }) => {
  const size = async file => {
    await openFresh(page, file);
    return page.locator('#field .player-icon').first().evaluate(el => el.getBoundingClientRect().width);
  };
  const seven = await size('7s.html');
  expect(await size('5s.html')).toBeGreaterThan(seven * 1.15);
  expect(await size('futsal.html')).toBeGreaterThan(seven * 1.15);
});
