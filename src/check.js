import {gzipSync, brotliCompressSync} from 'node:zlib';
import {inspectWasm, islandProblems} from './wasm.js';
import {compareInterfaces} from './abi.js';

export {inspectWasm, islandProblems, formatType} from './wasm.js';
export {compareInterfaces, typeDeclarations} from './abi.js';

function validateLimits(...values) {
  for (const n of values) {
    if (n !== undefined && (!Number.isSafeInteger(n) || n < 0)) throw new RangeError('Budget must be a non-negative integer');
  }
}

export function checkModule(bytes, {maxGzip, maxBytes, island = false} = {}) {
  validateLimits(maxGzip, maxBytes);
  const result = inspectWasm(bytes);
  const problems = island ? islandProblems(result) : result.valid ? [] : ['Invalid Wasm for this engine'];
  result.gzip = gzipSync(bytes, {level: 9}).byteLength;
  result.brotli = brotliCompressSync(bytes).byteLength;
  if (result.bytes > maxBytes) problems.push('Raw size exceeds ' + maxBytes + ' B');
  if (result.gzip > maxGzip) problems.push('Gzip size exceeds ' + maxGzip + ' B');
  return {...result, problems, ok: !problems.length};
}

export function checkIsland(bytes, limits = {}) {
  return checkModule(bytes, {...limits, island:true});
}

export function checkChange(baseline, candidate, {maxIncrease, ...limits} = {}) {
  validateLimits(maxIncrease);
  const before = checkModule(baseline);
  const current = checkModule(candidate, limits);
  const diff = compareInterfaces(before, current);
  const problems = [...current.problems];
  if (!before.valid) problems.push('Invalid baseline Wasm');
  else if (diff.incomplete && current.valid) problems.push('Cannot compare incomplete function signatures');
  for (const change of diff.changes.filter(c => c.breaking)) {
    const name = [change.module,change.name].filter(k=>k !== undefined).map(k=>JSON.stringify(k)).join('.');
    problems.push(change.direction.slice(0,-1) + ' ' + name + ' ' + change.change +
      (change.change === 'changed' ? ': ' + change.before + ' => ' + change.after : ''));
  }
  if (diff.bytes > maxIncrease) problems.push('Raw growth exceeds ' + maxIncrease + ' B');
  return {...current, diff, problems, ok: !problems.length};
}
