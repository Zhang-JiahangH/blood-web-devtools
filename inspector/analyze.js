// Each run owns a fresh dedicated worker. We discard every input buffer on
// completion. Only the metadata and the optional size estimate leave the worker.
let script;
export function inspect(buffer, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Error('cancelled'));
    let worker;
    try {
      script ??= URL.createObjectURL(new Blob([WORKER_CODE], {type:'text/javascript'}));
      worker = new Worker(script);
    } catch {
      return reject(new Error('worker'));
    }
    const stop = () => {
      clearTimeout(timer);
      worker.terminate();
      signal.removeEventListener('abort', cancel);
    };
    const fail = code => {
      stop();
      reject(new Error(code));
    };
    const cancel = () => fail('cancelled');
    const timer = setTimeout(() => fail('timeout'), 30000);
    signal.addEventListener('abort', cancel, {once:true});
    worker.onerror = () => fail('worker');
    worker.onmessageerror = () => fail('worker');
    worker.onmessage = ({data}) => {
      if (data.error) return fail(data.error);
      stop();
      resolve(data.report);
    };
    try { worker.postMessage(buffer, [buffer]); }
    catch { fail('worker'); }
  });
}
