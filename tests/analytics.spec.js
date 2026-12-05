import { test, expect } from '@playwright/test';
import { openFresh, BASE } from './helpers.js';

test.describe('Analytics events', () => {
  test('actions and formation changes become GA events without player names', async ({ page }) => {
    await openFresh(page, '7s.html');
    await page.evaluate(() => {
      window.events = [];
      window.gtag = (type, name, params) => { if (type === 'event') window.events.push([name, params]); };
      formationBuilder.shareURL = () => {};
    });
    await page.locator('.my-team .player-name').first().evaluate(el => { el.textContent = 'Secret Name'; el.dispatchEvent(new Event('blur')); });
    await page.locator('#copyLinkBtn').click();
    await page.selectOption('#myTeamFormation', '222');
    const events = await page.evaluate(() => window.events);
    expect(events).toContainEqual(['share_link', { game_type: '7v7' }]);
    expect(events).toContainEqual(['formation_change', { game_type: '7v7', side: 'home', formation: '222' }]);
    expect(JSON.stringify(events)).not.toContain('SECRET');
  });

  test('opening a shared link is counted', async ({ page }) => {
    await openFresh(page, '7s.html');
    const hash = await page.evaluate(() => formationBuilder.buildShareUrl().split('#')[1]);
    await page.goto(`${BASE}/7s.html#${hash}`);
    await page.reload();
    await page.waitForSelector('.player');
    // The page's own gtag() queues calls on dataLayer until Google's script loads
    const names = await page.evaluate(() => window.dataLayer.filter(a => a[0] === 'event').map(a => a[1]));
    expect(names).toContain('open_shared_link');
  });
});

test.describe('Only real visitors are counted', () => {
  const GA = /googletagmanager\.com/;

  test('test runs and local copies never load Google Analytics', async ({ page }) => {
    const gaRequests = [];
    page.on('request', r => { if (GA.test(r.url())) gaRequests.push(r.url()); });
    await openFresh(page, '6s.html');
    await page.locator('#myTeamFormation').selectOption({ index: 1 });
    expect(gaRequests).toEqual([]);
    // Events still queue up locally, so the event tests above keep working
    expect(await page.evaluate(() => typeof window.gtag)).toBe('function');
  });

  test('a real visitor on the live site does load it', async ({ page }) => {
    // Serve the local files as if they were the live site, and hide the automation flag
    await page.route('https://easyfootballlineup.com/**', route => {
      const file = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      route.fulfill({ path: file });
    });
    let gaLoaded = false;
    await page.route(GA, route => { gaLoaded = true; route.fulfill({ body: '' , contentType: 'text/javascript' }); });
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    await page.goto('https://easyfootballlineup.com/futsal.html');
    await expect.poll(() => gaLoaded).toBe(true);
  });
});
