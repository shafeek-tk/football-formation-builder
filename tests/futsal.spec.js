// Futsal page: its own court, futsal formations, links from the other pages,
// and the formation guide.
import { test, expect } from '@playwright/test';
import { BASE, openFresh } from './helpers.js';

test('futsal page draws a futsal court with two teams of five', async ({ page }) => {
  await openFresh(page, 'futsal.html');
  await expect(page.locator('#field .pitch-svg.futsal-court')).toHaveCount(1);
  await expect(page.locator('#field .futsal-area')).toHaveCount(2);
  await expect(page.locator('#field .second-penalty-dot')).toHaveCount(2);
  await expect(page.locator('#field .player.my-team')).toHaveCount(5);
  await expect(page.locator('#field .player.opp-team')).toHaveCount(5);
  await expect(page).toHaveTitle(/Futsal Lineup Maker/);
});

test('futsal formations: 4-0 puts all four outfield players in one line', async ({ page }) => {
  await openFresh(page, 'futsal.html');
  await page.selectOption('#myTeamFormation', '40');
  await page.evaluate(() => window.formationBuilder.loadFormation());
  const tops = await page.locator('#field .player.my-team').evaluateAll(els =>
    els.slice(1).map(el => Math.round(parseFloat(el.style.top))));
  // Wide players sit a touch higher by design, so allow a small curve
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
});

test('futsal lineup survives a share link', async ({ page }) => {
  await openFresh(page, 'futsal.html');
  await page.selectOption('#myTeamFormation', '121');
  await page.evaluate(() => window.formationBuilder.loadFormation());
  const url = await page.evaluate(() => window.formationBuilder.buildShareUrl());
  await page.goto('about:blank');
  await page.goto(url);
  await page.waitForSelector('.player');
  await expect(page.locator('#myTeamFormation')).toHaveValue('121');
  await expect(page.locator('#field .pitch-svg.futsal-court')).toHaveCount(1);
});

test('the futsal image export uses the court', async ({ page }) => {
  await openFresh(page, 'futsal.html');
  const colour = await page.evaluate(async () => {
    const c = await window.formationBuilder.renderFieldToCanvas(document.getElementById('field'));
    const d = c.getContext('2d').getImageData(Math.round(c.width * 0.3), Math.round(c.height * 0.45), 1, 1).data;
    return [d[0], d[1], d[2]];
  });
  // Wooden floor: more red than green, more green than blue
  expect(colour[0]).toBeGreaterThan(colour[1]);
  expect(colour[1]).toBeGreaterThan(colour[2]);
});

test('other pages keep the grass pitch and link to futsal', async ({ page }) => {
  await openFresh(page, '5s.html');
  await expect(page.locator('#field .pitch-svg.futsal-court')).toHaveCount(0);
  await expect(page.locator('.mode-toggle a[href="futsal.html"]')).toHaveCount(1);
});

test('futsal guide page and sitemap entries exist', async ({ request }) => {
  const guide = await (await request.get(`${BASE}/formations/futsal.html`)).text();
  expect(guide).toContain('Futsal Formations');
  expect(guide).toContain('images/og/og-futsal.jpg');
  const sitemap = await (await request.get(`${BASE}/sitemap.xml`)).text();
  expect(sitemap).toContain('https://easyfootballlineup.com/futsal.html');
  expect(sitemap).toContain('https://easyfootballlineup.com/formations/futsal.html');
  expect((await request.get(`${BASE}/images/og/og-futsal.jpg`)).ok()).toBeTruthy();
});
