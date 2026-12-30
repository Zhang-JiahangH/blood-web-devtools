import css from './panel.css';

const bytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KiB' : (n / 1048576).toFixed(2) + ' MiB';
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

function el(type, cls, text) {
  const node = document.createElement(type);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function fields(e) {
  switch (e.kind) {
    case 'hydrated': return ['Ready', e.part, e.adopted + ' reused · ' + e.created + ' new'];
    case 'patch': return ['DOM', e.reason, plural(e.ops, 'op') + ' · ' + bytes(e.bytes)];
    case 'http': return [e.method, e.status || e.result, e.ms + ' ms · ' + bytes(e.bytes)];
    case 'sse': return ['SSE', e.event, 'stream'];
    case 'hmr': return ['HMR', e.event, e.buildMs + ' ms build · ' + e.swapMs + ' ms swap'];
  }
}

function save(data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}));
  a.download = 'blood-web-trace.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function advice(data) {
  const {islands, totals: t} = data;
  const issue = islands.find(i => i.issues.length);
  if (issue) return issue.name + ' · ' + issue.issues.join(' · ') + '. Check the island markup and asset path.';
  if (t.remounts) return plural(t.remounts, 'remount') + '. Compare server HTML with the initial view. Check node order, whitespace and props.';
  if (t.httpErrors) return plural(t.httpErrors, 'failed request') + '. Inspect the Network tab for the response.';
  if (!islands.length) return 'No islands found. Looking for [data-bw-island] in this document.';
  if (islands.some(i => !i.ready && i.mode === 'eager')) return 'Waiting for eager boot. If it stalls, check the Wasm request and browser console.';
  if (!t.events && islands.some(i => i.ready)) return 'No trace yet. Load this script before the trace-enabled blood-boot.min.js and interact with an island.';
  return '';
}

const filters = {All: () => true, DOM: e => e.kind === 'patch' || e.kind === 'hydrated',
  Network: e => e.kind === 'http' || e.kind === 'sse', HMR: e => e.kind === 'hmr'};

export function mountPanel(api, slot, nonce) {
  const host = document.createElement('blood-web-devtools');
  if (slot) host.setAttribute('inline', '');
  const shadow = host.attachShadow({mode: 'open'});
  const style = el('style', '', css);
  if (nonce) style.nonce = nonce;
  // The template is constant. All user and application data enters as text.
  shadow.innerHTML = `
    <button class="launcher" hidden>Blood · Devtools</button>
    <section aria-label="Blood Web Devtools">
      <header>
        <strong><i></i>Blood Web Devtools</strong>
        <button id="pause">Pause</button><button id="clear">Clear</button>
        <button id="save" title="Download trace as JSON">Export</button>
        <button id="close" title="Minimize" aria-label="Minimize">−</button>
      </header>
      <div class="metrics">
        <div><small>Last Wasm</small><b id="size" title="Reported bytes at last hydration, not total transfers">—</b></div>
        <div><small>Reused</small><b id="reuse">0</b></div>
        <div><small>Patch ops</small><b id="ops">0</b></div>
        <div><small>Patch data</small><b id="bytes">0 B</b></div>
      </div>
      <div class="island-head"><small>Islands</small><span id="count"></span></div>
      <div id="islands"></div>
      <div id="hint" role="status" hidden></div>
      <nav aria-label="Trace filter"><small>Page trace</small></nav>
      <div id="log" tabindex="0" aria-label="Recent events"></div>
      <footer><span id="state"></span><span id="retained"></span></footer>
    </section><div class="marker" hidden></div>`;
  shadow.prepend(style);
  (slot || document.body).append(host);
  const get = selector => shadow.querySelector(selector);
  let filter = 'All';
  let timer;
  const marker = get('.marker');
  function locate(node) {
    node.scrollIntoView({block: 'nearest', inline: 'nearest', behavior:'instant'});
    const r = node.getBoundingClientRect();
    clearTimeout(timer);
    Object.assign(marker.style, {top:r.top+'px', left:r.left+'px', width:r.width+'px', height:r.height+'px'});
    marker.hidden = false;
    timer = setTimeout(() => { marker.hidden = true; }, 1300);
  }

  for (const key of Object.keys(filters)) {
    const button = el('button', '', key);
    button.onclick = () => { filter = key; get('#log').scrollTop = 0; api.open(); };
    get('nav').append(button);
  }
  get('#save').onclick = () => save(api.snapshot());
  get('#pause').onclick = () => api.pause(!api.snapshot().paused);
  get('#clear').onclick = api.clear;
  get('#close').onclick = api.close;
  get('.launcher').onclick = api.open;
  let lastRoots = [], lastInfo = '';
  return {
    visible: () => !get('section').hidden,
    toggle(open) { get('section').hidden = !open; get('.launcher').hidden = open; },
    destroy() { clearTimeout(timer); host.remove(); },
    render(data, roots) {
      const {events, totals:t, islands, paused} = data;
      get('i').classList.toggle('paused', paused);
      get('#pause').textContent = paused ? 'Resume' : 'Pause';
      get('#size').textContent = t.lastWasmBytes ? bytes(t.lastWasmBytes) : '—';
      get('#reuse').textContent = t.adopted;
      get('#ops').textContent = t.ops;
      get('#bytes').textContent = bytes(t.patchBytes);
      get('#count').textContent = islands.filter(i => i.ready).length + ' / ' + islands.length + ' ready';
      const info = JSON.stringify(islands);
      if (lastInfo !== info || roots.some((n, i) => n !== lastRoots[i])) {
        get('#islands').replaceChildren(...islands.map((island, i) => {
          const row = el('button', 'island');
          row.title = 'Locate ' + island.name;
          const status = island.issues.length ? 'Check' : island.ready ? 'Ready' : 'Waiting';
          row.append(el('span','name',island.name), el('span','mode',island.mode),
            el('span',status === 'Ready' ? 'ok' : 'warn',status), el('span','locate','Locate ↗'));
          row.onclick = () => locate(roots[i]);
          return row;
        }));
        lastRoots = roots;
        lastInfo = info;
      }
      const hint = advice(data);
      get('#hint').hidden = !hint;
      get('#hint').textContent = hint;
      for (const b of shadow.querySelectorAll('nav button')) b.setAttribute('aria-pressed', String(filter === b.textContent));
      const filtered = events.filter(filters[filter]).reverse();
      const rows = filtered.map(e => {
        const [tag, label, detail] = fields(e);
        const row = el('div', 'trace');
        const warn = e.reason === 'remount' || e.event === 'error' || e.event === 'rollback' || (e.kind === 'http' && (!e.status || e.status >= 400));
        row.append(el('time','', (e.msSinceStart / 1000).toFixed(3) + 's'), el('span',warn ? 'warn' : e.kind,tag),
          el('span','name',label), el('span','detail',detail));
        return row;
      });
      get('#log').replaceChildren(...(rows.length ? rows : [el('p','empty', 'No events in this view')]));
      get('#state').textContent = paused ? 'Recording paused' : 'Recording · page-wide';
      get('#retained').textContent = filtered.length + ' of ' + plural(t.events, 'event') + (data.dropped ? ' · ' + data.dropped + ' evicted' : '');
    },
  };
}
