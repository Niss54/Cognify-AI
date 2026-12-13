const { chromium } = require('@playwright/test'),
  fs = require('fs'),
  assert = require('assert/strict'),
  { pathToFileURL } = require('url');
const dir = '.local-build/screens/';
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.COGNIFY_BROWSER });
  try {
    for (const width of [1440, 390, 320]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 1440 ? 850 : 844 },
        offline: true,
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.setDefaultTimeout(5000);
      await p.goto(pathToFileURL('devpost/site/index.html').href);
      const click = (q) => p.locator(q).click(),
        pick = (v) => click(`[data-value="${v}"]`),
        act = (v) => click(`[data-action="${v}"]`),
        next = () => act('next');
      const shot = async (name) => {
        assert.ok(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          name + ' overflow ' + width,
        );
        if (width === 1440 || (width === 390 && ['start', 'review', 'race'].includes(name)))
          await p.screenshot({
            path: dir + (width === 1440 ? '' : width + '-') + name + '.png',
            fullPage: true,
          });
      };
      await shot('welcome');
      await act('begin');
      await shot('start');
      await click('#teacher');
      await shot('guide');
      await p.keyboard.press('Escape');
      await pick('A');
      await shot('first');
      await next();
      await shot('reasons');
      await pick('height');
      await shot('height');
      await next();
      await shot('switch');
      await next();
      await shot('second');
      await pick('B');
      await shot('picked');
      await next();
      await shot('race');
      if (width === 1440) {
        await p.clock.install({ time: new Date('2026-10-10T10:00:00Z') });
        await p.clock.pauseAt(new Date('2026-10-10T10:00:02Z'));
        await p.locator('#play').evaluate((b) => b.click());
        for (let i = 1; i <= 60; i++) {
          await p.clock.runFor(i === 1 ? 111 : 100);
          await shot('race' + i);
        }
        assert.match(await p.innerText('#gap'), /Same position/);
        await p.clock.resume();
      } else
        await p.locator('#time').evaluate((e) => {
          e.value = '12';
          e.dispatchEvent(new Event('input', { bubbles: true }));
        });
      await shot('equal');
      await act('plus');
      await shot('proof');
      assert.match(await p.innerText('.track'), /26 m/);
      await next();
      await shot('tanks');
      await pick('A');
      await shot('tanka');
      await p.fill('#rateA', '3');
      await shot('rate1');
      await p.fill('#rateB', '1');
      await shot('rates');
      await next();
      await shot('review');
      assert.match(await p.innerText('#view'), /Rates verified/);
      const file = p.waitForEvent('download');
      await act('json');
      const d = JSON.parse(fs.readFileSync(await (await file).path(), 'utf8'));
      assert.equal(d.goal, 'delayed');
      assert.ok(d.repeated);
      await act('plan');
      await shot('plan');
      await p
        .locator('#goal')
        .fill(
          'Tomorrow, compare two plants with different starting heights. Ask for a prediction before showing the graph.',
        );
      await p.locator('#goal').blur();
      await shot('edited');
      await click('summary');
      await shot('key');
      await act('back');
      await click('#restart');
      assert.equal(await p.locator('#next').isDisabled(), true);
      assert.deepEqual(errors, []);
      console.log('PASS', width);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
