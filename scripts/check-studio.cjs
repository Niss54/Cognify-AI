// Run against a local studio. Provide STUDIO_LESSON_ID to also test a saved classroom.
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
const baseURL = 'http://127.0.0.1:' + Number(process.env.PORT || 3240);
const stage = process.env.STUDIO_LESSON_ID;
async function run() {
  const browser = await chromium.launch({executablePath:process.env.COGNIFY_BROWSER});
  try {
    const context = await browser.newContext({
      baseURL, locale:'en-US', viewport:{width:1440,height:900},
      storageState:process.env.STUDIO_BROWSER_STATE || undefined,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors=[];
    page.on('pageerror', error => errors.push(error.name));
    async function visit(path, ready) {
      const start=Date.now();
      const response = await page.goto(path,{waitUntil:'domcontentloaded',timeout:95000});
      assert.equal(response.status(),200);
      await ready();
      await page.waitForTimeout(800);
      assert.equal(await page.getByText(/This page couldn.t load/).count(),0);
      assert.deepEqual(errors,[]);
      console.log('PASS',path.split('/').slice(0,2).join('/'),Date.now()-start,'ms');
    }
    const button = name=>page.getByRole('button',{name}).first();
    await visit('/',async()=>{
      await button(/Enter Classroom/i).waitFor();
      if (stage) await page.getByText('Ahead or faster?', {exact:true}).first().waitFor();
      else await button(/Import Classroom/).waitFor();
      assert.equal(await page.getByRole('dialog',{name:/Enter Access Code/}).count(),0,'Use an authorized browser session');
    });
    await visit('/?motion=delayed',async()=>{
      await page.waitForFunction(()=>Array.from(document.querySelectorAll('textarea,[contenteditable=true]')).some(el=>/plants that start/.test(el.value||el.textContent)));
    });
    if (stage) await visit('/classroom/'+encodeURIComponent(stage),async()=>{
      await button('Export PPTX').waitFor();
      await button('Export PPTX').click();
      await page.getByRole('menuitem',{name:/Export Classroom ZIP/i}).waitFor();
      await page.keyboard.press('Escape');
      const edit = page.getByRole('switch',{name:/Edit course/i}).first();
      if (await edit.isVisible()) await edit.click();
      await button('Undo').waitFor();
      await page.getByRole('switch',{name:/Done editing/i}).first().click();
      await button('Open Whiteboard').waitFor();
    });
  } finally {
    await browser.close();
  }
}
run().catch(e=>{console.error(e.message.slice(0,390));process.exitCode=1});
