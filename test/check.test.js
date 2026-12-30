import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, rm, writeFile, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {checkIsland} from '../src/check.js';
import {checkSite} from '../src/site.js';

const counter = await readFile(new URL('../demo/vendor/counter.wasm',import.meta.url));
const cli = (...args) => spawnSync(process.execPath,['cli.js',...args],{encoding:'utf8'});

test('real Blood island has the four required exports and respects exact limits', () => {
  const {gzip,bytes,imports,ok} = checkIsland(counter);
  assert.equal(bytes,78991);
  assert.deepEqual(imports,[]);
  assert.equal(ok,true);
  assert.equal(checkIsland(counter,{maxBytes:bytes,maxGzip:gzip}).ok,true);
  assert.equal(checkIsland(counter,{maxBytes:bytes-1,maxGzip:gzip-1}).problems.length,2);
  assert.throws(() => checkIsland(counter,{maxGzip:-1}), RangeError);
});

test('a different Wasm module is identified without evaluating its imports', () => {
  const mod = Buffer.from('0061736d01000000010401600000020701016101620000','hex');
  const result = checkIsland(mod);
  assert.equal(result.imports.length,1);
  assert.equal(result.problems.length,5);
  assert.equal(result.ok,false);
  assert.match(checkIsland(Buffer.from('<html>404')).problems[0],/Invalid Wasm/);
});

test('CLI separates usage errors, validation failures, and successful builds', () => {
  const module = 'demo/vendor/counter.wasm';
  assert.equal(cli('--max-bytes','-7',module).status,2);
  assert.equal(cli('--site','.',module).status,2);
  assert.equal(cli('--max-gzip','40000',module).status,0);
  const failure = cli('--json','--max-gzip','30000',module,'missing.wasm');
  assert.equal(failure.status,1);
  assert.deepEqual(JSON.parse(failure.stdout).map(r=>r.ok),[false,false]);
});

async function project(t) {
  const temp = await mkdtemp(path.join(tmpdir(),'bw-check-'));
  t.after(() => rm(temp,{recursive:true,force:true}));
  await mkdir(path.join(temp,'site','nested'),{recursive:true});
  await writeFile(path.join(temp,'site','counter.wasm'),counter);
  return temp;
}

test('static scan honors the base tag, inert markup and distinct page references', async t => {
  const root = path.join(await project(t),'site');
  await writeFile(path.join(root,'nested','index.html'),`<base href="/">
    <template><div data-bw-island="inert"></div></template>
    <div data-bw-island="ok" data-bw-src="counter.wasm?v=123"></div>
    <div data-bw-island="ok" data-bw-src="/counter.wasm#again"></div>`);
  const reports = await checkSite(root,{maxGzip:40000});
  assert.equal(reports.length,2);
  assert.equal(reports[0].islands,2);
  assert.deepEqual(reports[1].usedBy,['nested/index.html:3','nested/index.html:4']);
  assert.ok(reports.every(r=>r.ok));
  const result = cli('--site',root,'--json','--max-gzip','31000');
  assert.equal(result.status,1);
  assert.equal(JSON.parse(result.stdout)[1].ok,false);
});

test('bad props, missing Wasm, boot script and lazy chunk have line numbers', async t => {
  const root = path.join(await project(t),'site');
  await writeFile(path.join(root,'index.html'),`<script type="module" src="/blood-boot.min.js"></script>
    <div data-bw-island="bad" data-bw-feat="net" data-bw-src="/missing.wasm" data-bw-props="xyz"></div>`);
  const [page] = await checkSite(root);
  assert.equal(page.ok,false);
  assert.equal(page.problems.length,4);
  assert.match(page.problems.join(' '),/Line 1 .*blood-net.min.js/);
  assert.match(page.problems.join(' '),/Line 2 .*Wasm not found/);
});

test('asset references stay inside the site. Remote URLs are never fetched', async t => {
  const temp = await project(t);
  const root = path.join(temp,'site');
  await writeFile(path.join(temp,'outside.wasm'),counter);
  await symlink(path.join(temp,'outside.wasm'),path.join(root,'link.wasm'));
  await writeFile(path.join(root,'index.html'),`<div data-bw-island="link" data-bw-src="/link.wasm"></div>
    <div data-bw-island="remote" data-bw-src="https://example.invalid/remote.wasm?hidden"></div>`);
  const reports = await checkSite(root);
  assert.equal(reports.length,1);
  assert.equal(reports[0].problems.length,1);
  assert.equal(reports[0].warnings.length,1);
  assert.ok(!JSON.stringify(reports).includes('hidden'));
});

test('a site without any static islands does not silently pass', async t => {
  const root = path.join(await project(t),'site');
  const [result] = await checkSite(root);
  assert.equal(result.ok,false);
  assert.match(result.problems[0],/No static/);
});
