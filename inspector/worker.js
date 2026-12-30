import {inspectWasm} from '../src/wasm.js';

async function analyze(buffer) {
  const report = inspectWasm(buffer);
  if (!report.valid) throw new Error('invalid');
  if (report.imports.length + report.exports.length > 20000) throw new Error('many');
  const cost = [...report.imports,...report.exports].reduce((sum, s) =>
    sum + (s.signature?.params.length || 0) + (s.signature?.results.length || 0), 0);
  if (cost > 250000) throw new Error('many');
  if (typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([buffer]).stream().pipeThrough(new CompressionStream('gzip'));
      report.gzip = (await new Response(stream).arrayBuffer()).byteLength;
    } catch { /* A size estimate is optional. */ }
  }
  return report;
}

self.onmessage = async e => {
  try { self.postMessage({report:await analyze(e.data)}); }
  catch (err) { self.postMessage({error:err.message === 'many' ? 'many' : 'invalid'}); }
};
