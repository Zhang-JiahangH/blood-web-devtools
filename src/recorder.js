// Only retain fields that are needed for diagnostics. Never keep a reference
// to a trace, a DOM node, or a request/response in the history.
const number = v => Number.isFinite(v) && v >= 0 ? Math.min(Math.round(v), Number.MAX_SAFE_INTEGER) : 0;
const oneOf = (v, list, fallback) => list.includes(v) ? v : fallback;
const events = 'click dblclick pointerdown pointerup pointermove pointerover pointerout pointercancel lostpointercapture toggle scroll contextmenu focusin focusout change input submit keydown keyup close'.split(' ');
const phases = 'adopt mount remount route layout frame visible online hmr-swap exit-unmount'.split(' ');
const hmr = 'connected wasm css server ssr-sync contract-swap error rollback'.split(' ');

export function islandName(value) {
  return typeof value === 'string' && /^[\w.-]{1,72}$/.test(value) ? value : '(unnamed)';
}

function patchReason(reason) {
  if (typeof reason !== 'string') return 'patch';
  const [type, name] = reason.split(':');
  if (type === 'event') return oneOf(name, events, 'event');
  return oneOf(type, [...phases, 'fetch', 'sse', 'timer', 'shortcut', 'host'], 'patch');
}

export function normalize(d) {
  if (!d || typeof d !== 'object') return null;
  switch (d.kind) {
    case 'bwop':
      return {kind: 'patch', reason: patchReason(d.reason), ops: number(d.ops), bytes: number(d.bytes),
        created: number(d.created), adopted: number(d.adopted)};
    case 'hydrated':
      return {kind: 'hydrated', part: islandName(d.part), wasmBytes: number(d.wasmBytes),
        adopted: number(d.adopted), created: number(d.created)};
    // In v4 the fetch payload overwrites the original "http" kind.
    case 'http': case 'c.fetch': case 'timeout': case 'error':
      if (typeof d.method !== 'string' || typeof d.status !== 'number') return null;
      return {kind: 'http', result: oneOf(d.kind, ['timeout', 'error'], 'response'),
        method: oneOf(d.method.toUpperCase(), ['GET','HEAD','POST','PUT','DELETE','PATCH','OPTIONS'], 'HTTP'),
        status: number(d.status), bytes: number(d.bytes), ms: number(d.ms)};
    case 'sse':
      return {kind: 'sse', event: oneOf(d.name, ['open','message','error','close'], 'message')};
    case 'hmr':
      return {kind: 'hmr', event: oneOf(d.event, hmr, 'update'), buildMs: number(d.buildMs),
        swapMs: number(d.swapMs), status: number(d.status), patchBytes: number(d.patchBytes)};
    default:
      return null;
  }
}

const empty = () => ({events: 0, patches: 0, ops: 0, patchBytes: 0, remounts: 0, hydrated: 0,
  adopted: 0, created: 0, lastWasmBytes: 0, httpErrors: 0});

export function createRecorder(capacity = 200, clock = () => performance.now()) {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 5000) throw new RangeError('Invalid capacity');
  let start = clock();
  let paused = false;
  let totals = empty();
  const history = [];
  return {
    record(detail) {
      if (paused) return false;
      const event = normalize(detail);
      if (!event) return false;
      event.msSinceStart = number(clock() - start);
      totals.events++;
      if (event.kind === 'patch') {
        totals.patches++;
        totals.ops += event.ops;
        totals.patchBytes += event.bytes;
        if (event.reason === 'remount') totals.remounts++;
      } else if (event.kind === 'hydrated') {
        totals.hydrated++;
        totals.adopted += event.adopted;
        totals.created += event.created;
        totals.lastWasmBytes = event.wasmBytes;
      } else if (event.kind === 'http' && (!event.status || event.status >= 400)) {
        totals.httpErrors++;
      }
      if (history.length === capacity) history.shift();
      history.push(event);
      return true;
    },
    pause(value = true) { paused = Boolean(value); },
    clear() { history.length = 0; totals = empty(); start = clock(); },
    snapshot() {
      return {version: 1, paused, totals: {...totals}, dropped: totals.events - history.length,
        events: history.map(e => ({...e}))};
    },
  };
}

export function describeIsland(el) {
  const attr = name => el.getAttribute('data-bw-' + name);
  const mode = oneOf((attr('boot') || '').toLowerCase(), ['visible','interact','idle','manual'], 'eager');
  const ready = attr('hydrated') === '1';
  const props = attr('props') || '';
  const issues = [];
  if (!attr('src')?.trim()) issues.push('Missing data-bw-src');
  if (!attr('island')?.trim()) issues.push('Empty data-bw-island');
  if (props.length % 2 || /[^0-9a-f]/i.test(props)) issues.push('Invalid hex in data-bw-props');
  return {name: islandName(attr('island')), mode, ready, issues};
}
