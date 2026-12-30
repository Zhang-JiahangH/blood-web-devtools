import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {inspectWasm, typeDeclarations} from '../src/check.js';

test('tsc accepts real Blood declarations, insists on BigInt, then JS calls INIT', async t => {
  const dir = await mkdtemp(path.join(tmpdir(),'blood-ts-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const wasm = await readFile('demo/vendor/counter.wasm');
  const types = typeDeclarations(inspectWasm(wasm));
  await writeFile(path.join(dir,'counter.d.ts'), types);
  await writeFile(path.join(dir,'use.ts'), `
    import type {WasmExports, WasmImports} from './counter';
    export function open(bytes: Uint8Array<ArrayBuffer>): bigint {
      const module = new WebAssembly.Module(bytes);
      const imports: WasmImports = {};
      const instance = new WebAssembly.Instance(module, imports);
      const e = instance.exports as WasmExports;
      e.__wasm_call_ctors();
      if (false) {
        // @ts-expect-error Blood takes an i64 handle here.
        e.bw_call(0, 0, 0, 0, 0, 0, 0);
      }
      return e.bw_call(0, 0n, 0, 0, 0, 0, 0);
    }
  `);
  const tsc = spawnSync(process.execPath,['node_modules/typescript/bin/tsc',
    '--strict','--target','es2022','--module','commonjs','--lib','es2022,dom',
    '--skipLibCheck','false',path.join(dir,'use.ts')],{encoding:'utf8'});
  assert.equal(tsc.status,0,tsc.stdout + tsc.stderr);
  const {open} = await import(pathToFileURL(path.join(dir,'use.js')).href);
  assert.equal(typeof open(wasm),'bigint');
});
