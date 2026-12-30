import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRecorder, describeIsland, normalize} from '../src/recorder.js';
import {checkReport} from '../src/report.js';

const boot = {kind:'hydrated',part:'demo',wasmBytes:3300,adopted:7,created:0};
const click = {kind:'bwop',reason:'event:click',ops:1,bytes:32,created:0};

test('patch and hydration counters do not double-count node adoption', () => {
  const r = createRecorder();
  r.record({...click,reason:'adopt',adopted:7});
  r.record(boot);
  r.record(click);
  const {totals} = r.snapshot();
  assert.equal(totals.adopted,7);
  assert.equal(totals.patchBytes,64);
  assert.equal(totals.ops,2);
  assert.equal(totals.lastWasmBytes,3300);
});

test('bounded history preserves totals and does not share mutable events', () => {
  let now = 40;
  const r = createRecorder(2, () => now++);
  r.record(boot);
  r.record(click);
  r.record(click);
  const state = r.snapshot();
  assert.equal(state.dropped,1);
  assert.equal(state.events[0].msSinceStart,2);
  state.events[0].ops = 42;
  assert.equal(r.snapshot().events[0].ops,1);
  r.pause();
  assert.equal(r.record(click),false);
  r.clear();
  assert.equal(r.snapshot().totals.ops,0);
  r.pause(false);
  assert.ok(r.record(click));
});

test('both http and overwritten v4 fetch kinds omit private payload fields', () => {
  for (const kind of ['http','c.fetch','error','timeout']) {
    const event = normalize({kind,method:'get',url:'/token?secret',preview:'secret',status:200,bytes:121,ms:15});
    assert.equal(event.kind,'http');
    assert.equal(event.method,'GET');
    assert.ok(!JSON.stringify(event).includes('secret'));
  }
  for (const event of [
    {kind:'sse',data:'secret',name:'secret'},
    {kind:'hmr',event:'error',note:'secret',path:'secret'},
    {kind:'bwop',reason:'sse:secret'},
    {kind:'hydrated',part:'<secret>'},
  ]) assert.ok(!JSON.stringify(normalize(event)).includes('secret'));
  assert.equal(normalize({kind:'unknown'}),null);
  assert.equal(normalize(null),null);
});

test('invalid input cannot make the recorder report negative byte sizes', () => {
  assert.equal(normalize({...click,bytes:-45}).bytes,0);
  assert.equal(normalize({...click,ops:NaN}).ops,0);
  assert.throws(() => createRecorder(0),RangeError);
});

test('reports reject remounts even after the original event was evicted', () => {
  const r = createRecorder(1);
  const report = () => ({...r.snapshot(),islands:[]});
  assert.equal(checkReport(report()).ok,false);
  r.record(boot);
  assert.ok(checkReport(report()).ok);
  r.record({...click,reason:'remount'});
  r.record(click);
  assert.equal(checkReport(report()).ok,false);
  assert.match(checkReport(report()).problems[0],/remount/);
  r.record({kind:'error',method:'GET',status:0});
  assert.equal(checkReport(report()).problems.length,2);
  assert.equal(checkReport({version:2}).ok,false);
});

test('manual boot can wait, eager boot must be ready', () => {
  const r = createRecorder();
  r.record(boot);
  const stub = attrs => describeIsland({getAttribute:k => attrs[k]});
  const attrs = {'data-bw-island':'lazy', 'data-bw-src':'./lazy.wasm','data-bw-boot':'manual'};
  const report = {...r.snapshot(),islands:[stub(attrs)]};
  assert.ok(checkReport(report).ok);
  report.islands[0].mode = 'eager';
  assert.equal(checkReport(report).ok,false);
  assert.equal(stub({...attrs,'data-bw-props':'gg'}).issues.length,1);
});
