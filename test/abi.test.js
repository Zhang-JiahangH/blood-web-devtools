import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {checkChange, checkIsland, compareInterfaces, formatType, inspectWasm, typeDeclarations} from '../src/check.js';

const counter = readFileSync('demo/vendor/counter.wasm');
const slots = readFileSync('demo/vendor/slots-counter.wasm');
const run = (...args) => spawnSync(process.execPath, ['cli.js', ...args], {encoding:'utf8'});
const raw = hex => Uint8Array.from(Buffer.from(hex,'hex'));

// Tiny deterministic modules for boundary tests only. All lengths fit one LEB byte.
function sample({wide = true, rename = false, hasStart = false} = {}) {
  const section = (id, content) => [id, content.length, ...content];
  const fn = (name, i) => [name.length,...Buffer.from(name),0,i];
  return new Uint8Array([
    0,97,115,109,1,0,0,0,
    ...section(1,[4, 96,2,127,127,1,127, 96,2,127,127,0,
      96,7,127,wide ? 126 : 127,127,127,127,127,127,1,126, 96,0,0]),
    ...section(3,[4,0,1,2,3]),
    ...section(5,[1,0,1]),
    ...section(7,[4,6,...Buffer.from('memory'),2,0,...fn('blood_alloc',0),...fn('blood_free',1),...fn(rename ? 'next_fn' : 'bw_call',2)]),
    ...(hasStart ? section(8,[3]) : []),
    ...section(10,[4, 4,0,65,0,11, 2,0,11, 4,0,66,0,11, 3,0,0,11]),
  ]);
}

test('real upstream builds have identical signatures and different section sizes', () => {
  const current = checkChange(counter, slots, {island:true, maxIncrease:0});
  assert.ok(current.ok);
  assert.deepEqual(current.diff.changes,[]);
  assert.equal(current.diff.bytes,-59698);
  assert.equal(current.sections.reduce((sum,s)=>sum+s.bytes,0),slots.byteLength);
  assert.equal(current.sections.find(s=>s.name==='Code').bytes,18577);
  const call = current.exports.find(e => e.name === 'bw_call');
  assert.equal(formatType(call), '(i32, i64, i32, i32, i32, i32, i32) -> i64');
  assert.equal(checkChange(slots,counter,{maxIncrease:59697}).ok,false);
  assert.equal(checkChange(slots,counter,{maxIncrease:59698}).ok,true);
});

test('identical export names with i64 changed to i32 fail the island and diff checks', () => {
  const a = sample(), b = sample({wide:false});
  assert.equal(checkIsland(a).ok,true);
  assert.equal(checkIsland(b).ok,false);
  assert.match(checkIsland(b).problems.join(),/bw_call expects/);
  const result = checkChange(a,b);
  assert.equal(result.ok,false);
  assert.equal(result.diff.changes[0].change,'changed');
  assert.match(result.problems.join(),/i64.*=>.*i32/);
  const rename = checkChange(a,sample({rename:true}));
  assert.deepEqual(rename.diff.changes.map(c=>[c.change,c.breaking]),[['removed',true],['added',false]]);
});

test('structural inspection leaves a trapping Wasm start function uncalled', () => {
  const wasm = sample({hasStart:true});
  assert.equal(checkIsland(wasm).ok,true);
  assert.ok(inspectWasm(wasm).sections.some(s=>s.name==='Start'));
});

test('real Blood i32 and i64 builds keep the same name but change the JS call', () => {
  const inputs = [32,64].map(n => readFileSync('demo/interop/duration' + n + '.wasm'));
  const change = checkChange(...inputs);
  assert.equal(change.diff.bytes,6);
  assert.equal(change.ok,false);
  assert.deepEqual(change.diff.changes.map(c => c.name),['duration_ms']);
  const [old,current] = inputs.map(bytes => {
    const e = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
    e.__wasm_call_ctors?.();
    return e.duration_ms;
  });
  assert.equal(old(10,35),25);
  assert.throws(() => current(10,35), TypeError);
  assert.equal(current(10n,35n),25n);
  assert.match(typeDeclarations(inspectWasm(inputs[1])),/duration_ms.*arg0: bigint, arg1: bigint.*=> bigint/);
});

test('a non-function import does not shift re-exported function indices', () => {
  const hex = '0061736d0100000001060160017e017e020e020165016d02000101650166000007050101660000';
  // The imports are e.m (memory) and e.f (function).
  const bytes = raw(hex);
  const report = inspectWasm(bytes);
  assert.ok(report.valid);
  assert.equal(formatType(report.exports[0]), '(i64) -> i64');
  assert.deepEqual(report.exports[0].signature, report.imports[1].signature);
  assert.match(typeDeclarations(report),/"f": \(arg0: bigint\) => bigint/);
  const empty = inspectWasm(raw('0061736d01000000'));
  assert.equal(compareInterfaces(empty,report).changes.filter(c=>c.breaking).length,2);
});

test('the same global name cannot hide a type, mutability or table change', () => {
  const module = flags => inspectWasm(raw('0061736d010000000608017f' + flags + '418080010b07050101670300'));
  const immutable = module('00'), mutable = module('01');
  assert.equal(formatType(immutable.exports[0]),'i32');
  assert.equal(formatType(mutable.exports[0]),'mut i32');
  assert.equal(compareInterfaces(immutable,mutable).ok,false);
  const table = min => inspectWasm(raw('0061736d010000000404017000' + min + '07050101740100'));
  assert.equal(formatType(table('01').exports[0]),'1..* funcref');
  assert.equal(compareInterfaces(table('01'),table('02')).changes[0].breaking,true);
});

test('re-exported globals use their index space and keep their types', () => {
  const mod = inspectWasm(raw('0061736d0100000002080101650167037e000606017f01410b0b0709020161030001620301'));
  assert.equal(mod.valid,true);
  assert.deepEqual(mod.exports.map(formatType),['i64','mut i32']);
});

test('typed array offsets, custom sections and invalid inputs are handled explicitly', () => {
  const buffer = new Uint8Array([1,2,3,...sample(),0,3,2,97,98,42]);
  const parsed = inspectWasm(buffer.subarray(3,buffer.length-1));
  assert.equal(parsed.sections.at(-1).label,'ab');
  assert.equal(parsed.sections.at(-1).bytes,5);
  assert.equal(inspectWasm(new Uint8Array([0])).valid,false);
  assert.throws(()=> typeDeclarations(inspectWasm(new Uint8Array())),/complete/);
  assert.equal(checkChange(new Uint8Array(),slots).ok,false);
});

test('CLI separates changed size and interface results', () => {
  const a = 'demo/vendor/counter.wasm', b = 'demo/vendor/slots-counter.wasm';
  const pass = run('--json','--compare',a,b,'--max-increase','0');
  assert.equal(pass.status,0);
  assert.equal(JSON.parse(pass.stdout)[0].diff.bytes,-59698);
  assert.equal(run('--module','--compare',b,a,'--max-increase','10').status,1);
  assert.equal(run('--types',b,'--json').status,2);
  assert.equal(run('--compare',b).status,2);
  assert.equal(run('--max-increase','4',b).status,2);
  assert.equal(run('--types',b).stdout,typeDeclarations(inspectWasm(slots)));
});
