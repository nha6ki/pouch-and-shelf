// Run from the repository root with Node.js 24 and Playwright 1.62.1.
// npm install --no-save --package-lock=false playwright@1.62.1
// npx playwright install chromium firefox
// node qa/inventory.cjs /tmp/pouch-qa
// BROWSER=firefox WIDTH=390 node qa/inventory.cjs /tmp/pouch-qa-firefox
const playwright = require('playwright');
const engine = process.env.BROWSER || 'chromium';
const width = Number(process.env.WIDTH || 1280);
if (!['chromium','firefox'].includes(engine) || !Number.isInteger(width) || width<320) {
  throw new Error('Use chromium or firefox and a viewport width of at least 320 pixels.');
}
const viewport = {width,height:width<768?844:900};
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '../docs');
const out = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pouch-qa-')));
fs.mkdirSync(out, {recursive:true});
console.log('Evidence directory',out);
const url = 'http://localhost/index.html?lang=en#';
const checks = [];
const shot = async (area, name) => {
  await area.screenshot({path:path.join(out, name+'.jpg'), quality:90, animations:'disabled'});
};
async function run(browser) {
  const report = {engine,viewport,browser:browser.version(), playwright:require('playwright/package.json').version,
    node:process.version, bundleSHA256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'store.js'))).digest('hex'),
    timeZone:'Asia/Tokyo', initialClock:'2026-12-04T12:00:00+09:00', checks};
  const record = (id, actual, expected, images) => {
    assert.deepEqual(actual, expected, id);
    checks.push({id, result:'PASS', expected, actual, images});
    console.log(id,'PASS',JSON.stringify(actual));
  };
  let page;
  async function fresh(view) {
    if(page) await page.close();
    page = await browser.newPage({viewport,timezoneId:report.timeZone, locale:'en-US'});
    page.setDefaultTimeout(12000);
    await page.clock.setFixedTime(new Date(report.initialClock));
    // Use the checked-in static site as-is, with no external store or network service.
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      const file = path.join(root, path.basename(u.pathname));
      return u.origin==='http://localhost' && fs.existsSync(file) ? route.fulfill({path:file}) : route.abort();
    });
    await page.goto(url+view);
    await ready(view);
  }
  const test = id => page.getByTestId(id);
  const btn = name => page.getByRole('button',{name,exact:true});
  const ready = async view => {
    await page.locator({cart:'.cart-panel',store:'.desk',shop:'.trio-copy'}[view]).waitFor();
    await page.locator('.stock tbody tr').first().waitFor({state:'attached'});
  };
  async function go(view) { await page.goto(url+view); await ready(view); }
  const stock = () => page.locator('.stock');
  const salmon = async () => {
    const cells = await stock().locator('tbody tr').filter({hasText:'Salmon'}).locator('td').allInnerTexts();
    return {onHand:Number(cells[0]),excluded:cells[1],available:Number(cells[2]),trios:Number(await page.locator('.metrics b').nth(2).innerText())};
  };
  const quantities = async () => [Number(await test('line-set').locator('.quantity span').innerText()),Number(await test('line-C').locator('.quantity span').innerText())];
  async function submit() {
    await test('review').click();
    await test('checkout').click();
    await page.getByText(/Order confirmed/).waitFor();
    await go('store');
  }
  await fresh('shop');
  await test('add-set').click();
  await test('add-set').click();
  const before = await page.getByText(/More trios you can add/).innerText();
  await shot(page.locator('.trio-copy'),'capacity-before');
  await test('add-C').click();
  const after = await page.getByText(/More trios you can add/).innerText();
  await shot(page.locator('.trio-copy'),'capacity-after');
  await go('cart');
  const en = await quantities();
  const total = await page.locator('.pricebreak strong').innerText();
  await shot(page.locator('.cart-panel'),'cart-en');
  await btn('日本語').click();
  await page.locator('.pricebreak strong').filter({hasText:'注文合計'}).waitFor();
  const ja = await quantities();
  const jaTotal = await page.locator('.pricebreak strong').innerText();
  await shot(page.locator('.cart-panel'),'cart-ja');
  await btn('English').click();
  await page.locator('.pricebreak strong').filter({hasText:'Order total'}).waitFor();
  record('INV-01',{before,after,en,ja,total,jaTotal},{before:'More trios you can add: 1',after:'More trios you can add: 0',en:[2,1],ja:[2,1],total:'Order total ¥1,238',jaTotal:'注文合計 1,238円'},['capacity-before','capacity-after','cart-en','cart-ja']);
  const limited = [await btn('Tasting trio · Increase').isDisabled(),await btn('Salmon · Increase').isDisabled()];
  await btn('Salmon · Remove').click();
  const enabled = await btn('Tasting trio · Increase').isEnabled();
  await btn('Tasting trio · Increase').click();
  const third = Number(await test('line-set').locator('.quantity span').innerText());
  const limitAgain = await btn('Tasting trio · Increase').isDisabled();
  await shot(page.locator('.cart-panel'),'cart-limit');
  record('INV-02',{limited,enabled,third,limitAgain},{limited:[true,true],enabled:true,third:3,limitAgain:true},['cart-en','cart-limit']);
  await btn('Tasting trio · Decrease').click();
  await go('shop'); await test('add-C').click(); await go('cart');
  assert.deepEqual(await quantities(),[2,1]);
  await submit();
  await shot(stock(),'reserved');
  record('INV-03',await salmon(),{onHand:3,excluded:'Reserved 3',available:0,trios:0},['reserved']);
  const order = page.locator('.order');
  const orderId = await order.locator('strong').first().innerText();
  await order.getByText('Awaiting shipment',{exact:true}).waitFor();
  await shot(order,'order-open');
  await btn('Cancel').click();
  await page.getByText('Cancelled',{exact:true}).waitFor();
  assert.equal(await order.locator('strong').first().innerText(),orderId);
  await shot(order,'order-cancelled');
  await shot(stock(),'cancelled');
  record('INV-04',await salmon(),{onHand:3,excluded:'—',available:3,trios:3},['order-open','order-cancelled','reserved','cancelled']);
  await fresh('shop'); await test('add-C').click(); await go('cart'); await submit();
  const preShip = await salmon();
  await shot(stock(),'before-shipping');
  await btn('Ship order').click();
  await page.getByText('Shipped',{exact:true}).waitFor();
  await shot(stock(),'shipped');
  record('INV-05',[preShip,await salmon()],[{onHand:3,excluded:'Reserved 1',available:2,trios:2},{onHand:2,excluded:'—',available:2,trios:2}],['before-shipping','shipped']);
  await fresh('store');
  const count = page.locator('.counting');
  await count.locator('summary').click();
  await count.locator('select').selectOption('C:C-02');
  await count.locator('input').fill('2');
  await btn('Save draft count').click();
  await page.getByLabel('Receiving lot').selectOption('C-02');
  await page.getByLabel('Pouches',{exact:true}).fill('2');
  await btn('Receive pouches').click();
  const received = await salmon();
  await shot(stock().locator('table'),'received');
  await btn('Apply saved count').click();
  await count.getByText(/C-02 · 2 · Recount needed/).waitFor();
  const lot = stock().locator('.lot-list .lot-row').filter({hasText:'Salmon · C-02'});
  await stock().getByText('Stock by lot',{exact:true}).click();
  const batch = () => lot.locator('small').innerText();
  const latestCount = count.locator('[aria-live] p').first();
  await shot(latestCount,'count-stale');
  await shot(lot,'lot-held');
  await shot(stock().locator('table'),'recount');
  record('INV-06',[received,await salmon(),await batch()],[{onHand:5,excluded:'—',available:5,trios:5},{onHand:5,excluded:'Recount 4',available:1,trios:1},'On hand 4 ／ Held 0 ／ Available 0'],['received','recount','count-stale','lot-held']);
  await count.locator('input').fill('4'); await btn('Save draft count').click(); await btn('Apply saved count').click();
  await count.getByText(/C-02 · 4 · Applied/).waitFor();
  await shot(latestCount,'count-applied');
  await shot(lot,'lot-released');
  await shot(stock().locator('table'),'restored');
  record('INV-07',[await salmon(),await batch()],[{onHand:5,excluded:'—',available:5,trios:5},'On hand 4 ／ Held 0 ／ Available 4'],['recount','restored','count-applied','lot-released']);
  await fresh('store');
  const days=[];
  for(const time of ['2026-12-11T23:59:59+09:00','2026-12-12T00:00:00+09:00']){
    await page.clock.setFixedTime(new Date(time)); await page.reload(); await ready('store');
    await stock().getByText('Stock by lot',{exact:true}).click();
    const expiringLot=stock().locator('.lot-list .lot-row').filter({hasText:'Salmon · C-01'});
    const status=await expiringLot.locator('span').innerText();
    await shot(expiringLot,days.length===0?'lot-in-date':'lot-expired');
    days.push({time,status,...await salmon()});
    await stock().getByText('Stock by lot',{exact:true}).click();
    await shot(stock(),days.length===1?'in-date':'expired');
  }
  record('INV-08',days,[{time:'2026-12-11T23:59:59+09:00',status:'2026-12-11 · In date',onHand:3,excluded:'—',available:3,trios:3},
    {time:'2026-12-12T00:00:00+09:00',status:'2026-12-11 · Expired',onHand:3,excluded:'Expired 1',available:2,trios:2}],['lot-in-date','lot-expired','in-date','expired']);
  assert.equal(checks.length,8);
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2)+'\n');
}
(async()=>{
  const browser = await playwright[engine].launch(engine==='chromium' ? {executablePath:process.env.CHROMIUM_PATH || undefined} : {});
  try { await run(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
