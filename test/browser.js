import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {serve} from '../scripts/serve.js';
import {checkReport} from '../src/report.js';

await mkdir('test-results', {recursive:true});
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
const {server, url} = await serve();
try {
  const page = await browser.newPage({viewport:{width:1310,height:760}, deviceScaleFactor:1});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => {if (msg.type() === 'error') errors.push(msg.text())});
  const snapshot = () => page.evaluate(() => window.BloodWebDevtools.snapshot());
  const button = (name) => page.getByRole('button',{name,exact:true});
  const ready = async (mode,engine = 'counter') => {
    await page.goto(url + 'hydration.html?mode=' + mode + '&engine=' + engine);
    await page.locator('[data-bw-hydrated="1"]').waitFor();
    await page.getByText('1 / 1 ready').waitFor();
    const state = await snapshot();
    console.log(engine,mode, JSON.stringify(state.totals));
    assert.equal(state.totals.hydrated, 1);
    assert.equal(state.totals.lastWasmBytes, (await readFile('demo/vendor/' + (engine === 'slots' ? 'slots-counter' : 'counter') + '.wasm')).length);
    assert.equal(state.events[0].reason, mode);
    return state;
  };

  const first = await ready('adopt');
  assert.ok(first.totals.adopted > 0);
  assert.equal(first.totals.created, 0);
  assert.equal(checkReport(first).ok,true);
  await button('Increment').click();
  await button('Increment').click();
  assert.equal(await page.locator('.counter__val').innerText(), '2');
  await page.locator('.trace').filter({hasText:'click'}).first().waitFor();
  const active = await snapshot();
  assert.equal(active.events.at(-1).reason,'click');
  assert.equal(active.totals.events, first.totals.events + 2);
  console.log('click', JSON.stringify(active.events.at(-1)));
  await page.screenshot({path:'test-results/demo.png',fullPage:true});

  await page.locator('button.island').click();
  await page.locator('.marker').waitFor();
  await button('Pause').click();
  await button('Decrement').click();
  assert.equal((await snapshot()).totals.events, active.totals.events);
  assert.equal(await page.locator('.counter__val').innerText(), '1');
  await button('Resume').click();
  await button('Clear').click();
  assert.equal((await snapshot()).totals.events, 0);
  await button('Increment').click();
  await button('Network').click();
  await page.getByText('No events in this view').waitFor();
  await button('All').click();
  await page.locator('.trace').first().waitFor();
  const download = page.waitForEvent('download');
  await button('Export').click();
  const report = JSON.parse(await readFile(await (await download).path(),'utf8'));
  assert.deepEqual(report, await snapshot());
  await button('Minimize').click();
  await page.locator('.launcher').click();
  await page.locator('button.island').waitFor();

  for (const mode of ['adopt','mount','remount']) {
    await ready(mode,'slots');
    await button('Increment').click();
    assert.equal(await page.locator('.counter__val').innerText(),'1');
  }
  const mount = await ready('mount');
  assert.ok(mount.totals.created > 0);
  assert.equal(mount.totals.adopted,0);
  const mismatch = await ready('remount');
  assert.equal(mismatch.totals.remounts,1);
  assert.equal(checkReport(mismatch).ok,false);
  await page.getByText(/Compare server HTML/).waitFor();
  await button('Increment').click();
  assert.equal(await page.locator('.counter__val').innerText(),'1');
  await page.setViewportSize({width:375,height:1380});
  await page.screenshot({path:'test-results/mobile.png'});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.addScriptTag({url:url+'dist/blood-web-devtools.js'});
  assert.equal(await page.locator('blood-web-devtools').count(),1);
  await page.evaluate(() => window.BloodWebDevtools.destroy());
  assert.ok(await page.evaluate(() => !window.__bwTrace && !document.querySelector('blood-web-devtools')));
  // Attach to an existing page using the floating layout, without the demo slot.
  await page.locator('[data-bw-devtools-panel]').evaluate(n => n.remove());
  await page.addScriptTag({url:url+'dist/blood-web-devtools.js'});
  await page.getByText('1 / 1 ready').waitFor();
  // A floating panel can cover the control on a narrow screen.
  await button('Minimize').click();
  await button('Increment').click();
  await page.locator('.launcher').click();
  await page.locator('.trace').first().waitFor();
  await page.evaluate(() => {
    const n = document.createElement('div');
    n.setAttribute('data-bw-island','broken');
    document.body.appendChild(n);
  });
  await page.getByText(/Missing data-bw-src/).waitFor();
  assert.equal((await snapshot()).islands.length,2);
  await page.evaluate(() => window.BloodWebDevtools.destroy());
  const standalone = new URL('../test-results/offline.html',import.meta.url);
  await page.context().setOffline(true);
  await page.goto(standalone.href);
  await page.getByText('1 / 1 ready').waitFor();
  assert.equal((await snapshot()).totals.lastWasmBytes,78991);
  await button('Increment').click();
  assert.equal(await page.locator('.counter__val').innerText(),'1');
  await page.getByRole('link',{name:'Mismatch'}).click();
  await page.getByText(/Compare server HTML/).waitFor();
  await page.getByRole('link',{name:/Slots/}).click();
  await page.getByText('1 / 1 ready').waitFor();
  assert.equal((await snapshot()).totals.lastWasmBytes,19293);
  await button('Increment').click();
  assert.equal(await page.locator('.counter__val').innerText(),'1');
  assert.deepEqual(errors, []);
  console.log('Chrome · real Blood island and panel checks passed');
} finally {
  await browser.close();
  server.close();
}
