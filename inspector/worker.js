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
      // Blob.stream() on a file: worker can try to load a blob:null URL in
      // WebKit. Feed the bytes directly so the page can keep connect-src 'none'.
      const input = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(buffer));
          controller.close();
        },
      });
      const reader = input.pipeThrough(new CompressionStream('gzip')).getReader();
      let size = 0;
      while (true) {
        const {value,done} = await reader.read();
        if (done) break;
        size += value.byteLength;
      }
      if (size > 0) report.gzip = size;
    } catch { /* A size estimate is optional. */ }
  }
  return report;
}

self.onmessage = async e => {
  try { self.postMessage({report:await analyze(e.data)}); }
  catch (err) { self.postMessage({error:err.message === 'many' ? 'many' : 'invalid'}); }
};
