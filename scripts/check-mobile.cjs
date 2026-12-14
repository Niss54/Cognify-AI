// Browser emulation only. Run against a production server on localhost.
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('@playwright/test');
const baseURL = process.env.TEST_ORIGIN || 'http://127.0.0.1:3240';
async function run() {
  for (const name of ['Pixel 7', 'iPhone 13']) {
    const engine = name.startsWith('iPhone') && process.env.TEST_WEBKIT ? webkit : chromium;
    const browser = await engine.launch({executablePath: engine === chromium ? process.env.COGNIFY_BROWSER : undefined});
    try {
      const context = await browser.newContext({...devices[name], baseURL, locale: 'en-US'});
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.name));
      page.setDefaultTimeout(90000);
      const home = await page.goto('/', {waitUntil: 'domcontentloaded'});
      assert.equal(home.status(), 200);
      await page.locator('[data-testid="home-requirement"],textarea').first().waitFor({state:'visible'});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), 'horizontal overflow');
      const health = await page.evaluate(async () => (await fetch('/api/health')).json());
      assert.equal(health.status, 'ok');
      console.log(name, engine.name(), 'home, viewport and health OK', health.capabilities);
      if (process.env.HOME_ONLY) continue;
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const manifest = await page.evaluate(async () => {
        const link = document.querySelector('link[rel=manifest]');
        return (await fetch(link.href)).json();
      });
      assert.equal(manifest.display,'standalone');
      assert.equal(manifest.start_url,'/');
      for (const icon of manifest.icons) {
        const response = await context.request.get(icon.src);
        assert.equal(response.status(),200);
        const png = await response.body();
        assert.equal(png.readUInt32BE(0),0x89504e47);
        assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
      }
      for (const link of manifest.shortcuts) {
        const response = await context.request.get(link.url);
        if (!response.ok()) console.error('Broken shortcut',link.url,response.status());
        assert(response.ok(),link.url);
      }
      const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k =>
        (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname)))).flat());
      assert(!cached.some(p => /^\/(api|auth|classroom)(\/|$)/.test(p)));
      assert.deepEqual(errors, []);
      await context.setOffline(true);
      await page.goto('/offline-test-nonexistent',{waitUntil:'domcontentloaded'});
      await page.getByText('You are offline', {exact:true}).first().waitFor({timeout:15000});
      await context.setOffline(false);
      assert.equal((await page.goto('/',{waitUntil:'domcontentloaded'})).status(),200);
      console.log(name,'manifest, icons, shortcuts, service worker, cache, offline and recovery OK');
    } finally { await browser.close(); }
  }
}
run().catch(e => {console.error(e.message.slice(0,320)); process.exitCode=1});
