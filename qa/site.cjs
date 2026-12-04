// Run with Node.js 24 and Playwright 1.62.1. Defaults to the local Pages build.
const pw = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '../docs');
const base = process.env.SITE_URL || 'http://localhost/';
async function test(browser, width, lang) {
  const page = await browser.newPage({viewport:{width,height:width===390?844:900},timezoneId:'Asia/Tokyo'});
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  if (!process.env.SITE_URL) await page.route('**/*',route=>{
    const u = new URL(route.request().url());
    const file = path.join(root,path.basename(u.pathname)||'index.html');
    return u.origin==='http://localhost' && fs.existsSync(file) ? route.fulfill({path:file}) : route.abort();
  });
  const ja = lang==='ja', suffix = ja?'-ja':'';
  const urls = ['shop','cart','orders','store'].map(x=>'?lang='+lang+'#'+x).concat([
    'guide-'+lang+'.html','project'+suffix+'.html','development'+suffix+'.html#published-tests',
    'market-research'+(ja?'':'-en')+'.html','launch-brief.html#'+lang,'insights.html?lang='+lang+'&mode=sample'
  ]);
  const el = selector=>page.locator(selector);
  const fits = async url=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),url+' overflow');
  for (const url of urls) {
    await page.goto(new URL(url,base).href,{timeout:30000});
    await el('ps-navigation .ps-language').waitFor({state:'attached'});
    await el('.ps-footer').waitFor();
    assert.equal(await el('html').getAttribute('lang'),lang,url);
    assert.deepEqual(await page.evaluate(async()=>{
      const images = [...document.querySelectorAll('img[src]')].filter(im=>im.getAttribute('src'));
      await Promise.all(images.map(im=>{im.loading='eager';return im.decode().catch(()=>{});}));
      return images.filter(im=>!im.naturalWidth).map(im=>im.src);
    }),[],url);
    if(width===390) {
      const menu=el('ps-navigation .ps-menu');
      await menu.click();
      assert.equal(await menu.getAttribute('aria-expanded'),'true');
      await fits(url);
      await menu.click();
    }
    if(url.startsWith('project')) {
      await el('[data-view=insights]').click();
      assert.match(await el('#try-view').getAttribute('href'),/mode=sample/);
      await el('[data-step="3"]').click();
      for (const id of ['#onhand','#counted']) assert.equal(await el(id).innerText(),'4');
    }
    if(url.startsWith('development')) await el('#published-tests').waitFor();
    if(url.startsWith('insights')) {
      const cards=el('.cards strong');
      assert.deepEqual((await cards.allInnerTexts()).map(s=>s.replace(/[^0-9.]/g,'')),['35332','1200','9.9','119']);
      await el('#methods summary').click();
      assert.match(await el('#methods').innerText(),/891/);
      await fits(url);
      await el('#channel').selectOption('email');
      const [download]=await Promise.all([page.waitForEvent('download'),el('#csv').click()]);
      const rows=fs.readFileSync(await download.path(),'utf8').trim().split(/\r?\n/).slice(1);
      assert.equal(rows.length,Number((await cards.nth(1).innerText()).replaceAll(',','')));
      assert.ok(rows.length>0 && rows.every(r=>/^SIMULATED,[^,]+,email,/.test(r)));
      await el('#mode').selectOption('live');
      assert.doesNotMatch(await el('#methods').textContent(),/891/);
    }
    await fits(url);
    assert.deepEqual(errors,[],url);
  }
  await page.close();
  console.log('PASS',browser.browserType().name(),browser.version(),width,lang,urls.length,'views');
}
(async()=>{
  for(const engine of ['chromium','firefox']){
    const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{});
    try {for(const width of [390,1280]) for(const lang of ['ja','en']) await test(browser,width,lang);}
    finally {await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
