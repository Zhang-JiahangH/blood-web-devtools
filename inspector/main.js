import counter from '../demo/vendor/counter.wasm';
import slots from '../demo/vendor/slots-counter.wasm';
import duration32 from '../demo/interop/duration32.wasm';
import duration64 from '../demo/interop/duration64.wasm';
import {compareInterfaces} from '../src/abi.js';
import {islandProblems} from '../src/wasm.js';
import {inspect} from './analyze.js';
import {t, setLanguage} from './text.js';
import {$,drawSlots,drawChart,drawChecks,drawDetails} from './view.js';

const query = new URLSearchParams(location.search);
let chinese = query.get('lang') === 'zh' || (query.get('lang') !== 'en' && navigator.language.toLowerCase().startsWith('zh'));
let side = 'current', tab = 'symbols', gzip = false;
let pair = {base:null,current:null};
let pending, error, diff, declarations;

function details() {
  if (!pair[side]) return;
  declarations = drawDetails(pair,diff,side,tab);
}
function render() {
  drawSlots(pair, pending, error);
  if (!pair[side]) {
    declarations = null;
    $('result').replaceChildren();
    $('checks').replaceChildren();
    $('stats').textContent = '';
    $('delta').replaceChildren();
    document.querySelector('.bars').replaceChildren();
    return;
  }
  drawChart(pair,gzip);
  drawChecks(pair,diff);
  details();
}
function reset() {
  pending?.abort();
  pending = null;
  error = null;
}
function replaceFiles(next, focus) {
  reset();
  pair = next;
  side = pair[focus] ? focus : pair.current ? 'current' : 'base';
  tab = pair.base?.example && pair.current?.example && pair.base.name.startsWith('duration') ? 'changes' : 'symbols';
  $('search').value = '';
  diff = pair.base && pair.current ? compareInterfaces(pair.base.report,pair.current.report) : null;
  render();
}
function example(name, data) {
  return {name,example:true, arrayBuffer:() => Uint8Array.from(atob(data),c => c.charCodeAt(0)).buffer};
}
async function read(file, signal) {
  let buffer;
  try { buffer = await file.arrayBuffer(); }
  catch { throw new Error('read'); }
  return {name:file.name,example:Boolean(file.example),report:await inspect(buffer,signal)};
}
async function load(files, target) {
  reset();
  if (!files.length) return render();
  if (files.length > 2 || files.some(f => f.size > 32 * 1024 * 1024)) {
    error = 'limit';
    return render();
  }
  const run = new AbortController();
  pending = run;
  drawSlots(pair,pending,null);
  try {
    const [first,second] = await Promise.all(files.map(file => read(file,run.signal)));
    if (run.signal.aborted) return;
    if (second) replaceFiles({base:first,current:second},'current');
    else if (target) replaceFiles({...pair,[target]:first},target);
    else replaceFiles({base:null,current:first},'current');
  } catch (err) {
    if (run.signal.aborted) return;
    reset();
    error = err.message;
    render();
  }
}
function loadExamples() {
  if (query.get('example') === 'bigint') load([example('duration32.wasm',duration32),example('duration64.wasm',duration64)]);
  else load([example('counter.wasm',counter),example('slots-counter.wasm',slots)]);
}

let destination;
function choose(key) {
  destination = key;
  $('pick').multiple = !key;
  $('pick').click();
}
$('pick').onchange = e => {
  const files = Array.from(e.target.files);
  e.target.value = '';
  load(files,destination);
};
$('choose').onclick = () => choose(null);
$('openBase').onclick = () => choose('base');
$('openCurrent').onclick = () => choose('current');
$('removeBase').onclick = () => replaceFiles({...pair,base:null},'current');
$('removeCurrent').onclick = () => replaceFiles({...pair,current:null},'base');
$('clear').onclick = () => replaceFiles({base:null,current:null},'current');
$('swap').onclick = () => replaceFiles({base:pair.current,current:pair.base},'current');
$('example').onclick = loadExamples;
$('lang').onclick = () => {
  chinese = !chinese;
  setLanguage(chinese);
  render();
};
$('raw').onclick = () => drawChart(pair,gzip = false);
$('gzip').onclick = () => drawChart(pair,gzip = true);
for (const n of document.querySelectorAll('[data-tab]')) {
  n.onclick = () => { tab = n.dataset.tab; details(); };
}
for (const n of document.querySelectorAll('[data-side]')) {
  n.onclick = () => { side = n.dataset.side; details(); };
}
$('search').oninput = details;

function dragTarget(e) { return e.target.closest?.('[data-slot]'); }
function highlight(active,slot) {
  document.body.classList.toggle('dragging',active && !slot);
  for (const n of document.querySelectorAll('[data-slot]')) n.classList.toggle('over',n === slot);
}
window.addEventListener('dragover',e => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  highlight(true,dragTarget(e));
});
window.addEventListener('dragleave',e => { if (!e.relatedTarget) highlight(false); });
window.addEventListener('drop',e => {
  e.preventDefault();
  highlight(false);
  load(Array.from(e.dataTransfer.files),dragTarget(e)?.dataset.slot);
});

function save(text, name, type) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([text],{type}));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),30000);
}
function reportFor(file) {
  if (!file) return null;
  return {...file.report, islandProblems:islandProblems(file.report)};
}
$('report').onclick = () => {
  // The report omits local filenames and binary contents.
  const data = {schema:1,baseline:reportFor(pair.base),candidate:reportFor(pair.current),diff};
  save(JSON.stringify(data,null,2) + '\n','wasm-inspection.json','application/json');
};
$('saveTypes').onclick = () => {
  if (declarations) save(declarations,'wasm-' + (side === 'base' ? 'a' : 'b') + '.d.ts','text/plain;charset=utf-8');
};
$('copy').onclick = async () => {
  const pre = $('result').querySelector('pre');
  try {
    await navigator.clipboard.writeText(declarations);
    if (pre.isConnected) $('copy').textContent = t('copied');
  } catch {
    if (!pre.isConnected) return;
    const range = document.createRange();
    range.selectNodeContents(pre);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $('copy').textContent = t('manual');
  }
};
setLanguage(chinese);
loadExamples();
