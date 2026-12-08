import { test, expect } from '@playwright/test';
import { BASE, shareState } from './helpers.js';

// Open a hand-written (AI-written) link on a clean browser
async function openLink(page, path) {
  await page.goto(`${BASE}/7s.html`);
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('eflTourSeen', '1'); });
  await page.goto('about:blank'); // a real page load, not just a hash change
  await page.goto(`${BASE}/${path}`);
  await page.waitForSelector('.player');
}

const pitchNames = (page, team) =>
  page.locator(`#field .player.${team} .player-name`).allTextContents();

test.describe('Readable lineup links', () => {
  test('names, formations, team names, kits and captain from a plain link', async ({ page }) => {
    await openLink(page, '7s.html#formation=2-3-1&away_formation=321'
      + '&home=Ali,Sam,Joe,Max,Raj,Tom,Ben,Zed&away=Lee,Kai,Dan,Omar,Zak,Ian,Vic'
      + '&home_name=Reds&away_name=Blues&home_kit=red&away_kit=navy&home_captain=Joe');
    // The readable hash is swapped for a normal share link
    expect(page.url()).toContain('#f=');
    await expect(page.locator('#myTeamFormation')).toHaveValue('231');
    await expect(page.locator('#awayTeamFormation')).toHaveValue('321');
    expect(await pitchNames(page, 'my-team')).toEqual(['ALI', 'SAM', 'JOE', 'MAX', 'RAJ', 'TOM', 'BEN']);
    expect(await pitchNames(page, 'opp-team')).toEqual(['LEE', 'KAI', 'DAN', 'OMAR', 'ZAK', 'IAN', 'VIC']);
    const state = await shareState(page);
    expect(state.b.h).toEqual(['ZED']); // 8th name goes to the bench
    expect(state.t.h).toEqual({ n: 'Reds', c: '#d7263d', k: 2 });
    expect(state.t.a).toEqual({ n: 'Blues', c: '#1e3a8a' });
    await expect(page.locator('#field .player.my-team .captain-badge')).toHaveCount(1);
  });

  test('players= splits into two fair teams, the same way every time', async ({ page }) => {
    const players = 'Ali:5:gk,Sam:4,Joe:5,Max:2,Raj:3,Tom:1,Ben:4,Lee:2:gk,Kai:3,Dan:5,Omar:2,Zak:4';
    await openLink(page, `5s.html#players=${players}`);
    const first = [await pitchNames(page, 'my-team'), await pitchNames(page, 'opp-team')];
    // One keeper each, in goal
    expect([first[0][0], first[1][0]].sort()).toEqual(['ALI', 'LEE']);
    const skill = Object.fromEntries(players.split(',').map(p => [p.split(':')[0].toUpperCase(), Number(p.split(':')[1])]));
    const state = await shareState(page);
    const total = (team, side) => [...team, ...(state.b?.[side] || [])].reduce((s, n) => s + skill[n], 0);
    expect(Math.abs(total(first[0], 'h') - total(first[1], 'a'))).toBeLessThanOrEqual(1);
    // Everyone is placed: 5 a side plus 1 sub each
    expect(state.b.h.length + state.b.a.length).toBe(2);

    await openLink(page, `5s.html#players=${players}`);
    expect([await pitchNames(page, 'my-team'), await pitchNames(page, 'opp-team')]).toEqual(first);
  });

  test('works on 11-a-side and futsal, short lists leave blank spots', async ({ page }) => {
    await openLink(page, '#formation=4-3-3&home=A1,A2,A3');
    await expect(page.locator('#myTeamFormation')).toHaveValue('433');
    expect(await pitchNames(page, 'my-team')).toEqual(['A1', 'A2', 'A3', '', '', '', '', '', '', '', '']);

    await openLink(page, 'futsal.html#formation=1-2-1&home=Gk,Fixo,Ala%20One,Ala+Two,Pivo');
    await expect(page.locator('#myTeamFormation')).toHaveValue('121');
    expect(await pitchNames(page, 'my-team')).toEqual(['GK', 'FIXO', 'ALA ONE', 'ALA TWO', 'PIVO']);
  });

  test('a readable link pasted into an open page loads too', async ({ page }) => {
    await openLink(page, '7s.html');
    await page.evaluate(() => { window.location.hash = 'formation=321&home=Pat,Rob'; });
    await expect(page.locator('#myTeamFormation')).toHaveValue('321');
    await expect(page.locator('#field .player.my-team .player-name').first()).toHaveText('PAT');
    expect(page.url()).toContain('#f=');
  });

  test('normal share links and unknown hashes are left alone', async ({ page }) => {
    await openLink(page, '7s.html#something-else');
    expect(page.url()).toContain('#something-else');
    const parsed = await page.evaluate(() => EFL.readableLinkState('#formation=N4IgdghgtgpiBc', 7));
    expect(parsed).toBeNull();
  });

  test('the examples in llms.txt open as full lineups', async ({ page }) => {
    const text = await (await page.request.get(`${BASE}/llms.txt`)).text();
    const links = [...text.matchAll(/`https:\/\/easyfootballlineup\.com\/([\w.]*#[^`{}]*)`/g)].map(m => m[1]);
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) {
      await openLink(page, link);
      expect(page.url()).toContain('#f=');
      for (const team of ['my-team', 'opp-team']) {
        const names = await pitchNames(page, team);
        expect(names.every(n => n.length > 0)).toBe(true);
      }
    }
  });
});
