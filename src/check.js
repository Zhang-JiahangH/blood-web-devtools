import {gzipSync, brotliCompressSync} from 'node:zlib';

const expected = {
  memory: 'memory',
  bw_call: 'function',
  blood_alloc: 'function',
  blood_free: 'function',
};

/** Inspect an island without instantiating the module or running a start function. */
export function checkIsland(bytes, {maxGzip, maxBytes} = {}) {
  for (const n of [maxGzip, maxBytes]) {
    if (n !== undefined && (!Number.isSafeInteger(n) || n < 0)) throw new RangeError('Budget must be a non-negative integer');
  }
  const result = {bytes: bytes.byteLength, gzip: gzipSync(bytes, {level: 9}).byteLength,
    brotli: brotliCompressSync(bytes).byteLength, imports: [], exports: [], problems: []};
  try {
    const mod = new WebAssembly.Module(bytes);
    result.imports = WebAssembly.Module.imports(mod);
    result.exports = WebAssembly.Module.exports(mod);
    if (result.imports.length) result.problems.push('Expected zero host imports, found ' + result.imports.length);
    for (const [name, kind] of Object.entries(expected)) {
      if (!result.exports.some(e => e.name === name && e.kind === kind)) {
        result.problems.push('Missing ' + kind + ' export: ' + name);
      }
    }
  } catch (e) {
    if (!(e instanceof WebAssembly.CompileError)) throw e;
    result.problems.push('Invalid Wasm for this engine');
  }
  if (result.bytes > maxBytes) result.problems.push('Raw size exceeds ' + maxBytes + ' B');
  if (result.gzip > maxGzip) result.problems.push('Gzip size exceeds ' + maxGzip + ' B');
  return {...result, ok: !result.problems.length};
}
