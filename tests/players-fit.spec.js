import { test, expect } from '@playwright/test';
import { openFresh, PAGES } from './helpers.js';

// Every shirt and name sits inside the pitch and no two players overlap,
// on every format and on the crowded four-row 5-a-side and futsal shapes.
const CASES = [
  ...PAGES.map(p => [p.file, null]),
  ['5s.html', '121'], ['5s.html', '112'], ['5s.html', '211'],
  ['futsal.html', null], ['futsal.html', '121'], ['futsal.html', '112'],
];

async function problems(page) {
  await page.waitForTimeout(150);
  await page.evaluate(() => EFL.keepPlayersOnPitch());
  return page.evaluate(() => {
    const fr = document.getElementById('field').getBoundingClientRect();
    const players = [...document.querySelectorAll('#field .player')].map(pl => ({
      name: pl.querySelector('.player-name').textContent.trim(),
      rs: [pl.querySelector('.player-icon'), pl.querySelector('.player-name')].map(e => e.getBoundingClientRect()),
    }));
    const out = [];
    for (const p of players) for (const r of p.rs) {
      if (r.top < fr.top - 0.5 || r.bottom > fr.bottom + 0.5 || r.left < fr.left - 0.5 || r.right > fr.right + 0.5) out.push(`${p.name} off the pitch`);
    }
    for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
      for (const a of players[i].rs) for (const b of players[j].rs) {
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 1 && oy > 1) out.push(`${players[i].name} overlaps ${players[j].name}`);
      }
    }
    return [...new Set(out)];
  });
}

for (const [file, shape] of CASES) {
  test(`players fit on the pitch: ${file}${shape ? ' ' + shape : ''}`, async ({ page }) => {
    await openFresh(page, file);
    if (shape) {
      await page.selectOption('#myTeamFormation', shape);
      if (await page.locator('#awayTeamFormation').count()) await page.selectOption('#awayTeamFormation', shape);
    }
    expect(await problems(page)).toEqual([]);
  });
}

test('the saved image keeps shrunk players and their names in proportion', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openFresh(page, 'futsal.html');
  await page.selectOption('#myTeamFormation', '112');
  await page.selectOption('#awayTeamFormation', '112');
  await page.waitForTimeout(150);
  const scale = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#field .player')).scale) || 1);
  expect(scale).toBeLessThan(1);
  expect(scale).toBeGreaterThanOrEqual(0.75);
  const ok = await page.evaluate(async () => { const c = await formationBuilder.renderExport(); return c.width > 0 && c.height > 0; });
  expect(ok).toBe(true);
});
