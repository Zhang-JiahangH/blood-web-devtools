import {formatType, islandProblems} from '../src/wasm.js';
import {typeDeclarations} from '../src/abi.js';
import {t} from './text.js';

export const $ = id => document.getElementById(id);
export function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}

const number = n => n.toLocaleString('en-US');
const signed = value => (value > 0 ? '+' : '') + number(value);
const bytes = value => number(value) + ' B';
const direction = d => t(d === 'imports' ? 'iconImport' : 'iconExport');
const qualified = s => s.module === undefined ? s.name : s.module + '.' + s.name;
const shortName = value => value.length > 260 ? value.slice(0,257) + '…' : value;

export function drawSlots(pair, pending, error) {
  const demo = pair.base?.example && pair.current?.example;
  const duration = demo && pair.base.name.startsWith('duration');
  const lang = document.documentElement.lang === 'zh-CN' ? 'zh' : 'en';
  $('source').textContent = t(pending ? 'waiting' : duration ? 'duration' : demo ? 'demo' : 'user');
  $('demoSwitch').hidden = !demo || pending;
  $('demoSwitch').href = '?example=' + (duration ? 'counters' : 'bigint') + '&lang=' + lang;
  $('demoSwitch').textContent = t(duration ? 'showCounters' : 'showDuration');
  $('lesson').hidden = !duration;
  $('lesson').textContent = duration ? t(pair.current.name === 'duration64.wasm' ? 'lesson64' : 'lesson32') : '';
  $('alert').hidden = !error;
  $('alert').textContent = error ? t(error) : '';
  const empty = !(pair.base || pair.current);
  $('work').hidden = empty;
  $('empty').hidden = !empty || pending;
  $('clear').disabled = empty && !pending;
  $('swap').disabled = empty || pending;
  for (const key of ['base','current']) {
    const file = pair[key];
    const slot = $(key);
    const fallback = key === 'base' ? 'addBase' : 'addCurrent';
    slot.classList.toggle('blank', !file);
    slot.querySelector('.remove').hidden = !file;
    slot.querySelector('.filebody b').textContent = file?.name ?? t(fallback);
    slot.querySelector('.filebody small').textContent = t(key) + (file?.example && !(pair.base?.example && pair.current?.example) ? ' · ' + t('sample') : '');
    slot.querySelector('.size').textContent = file ? bytes(file.report.bytes) : '';
    slot.querySelector('button').title = file ? file.name + ' · ' + bytes(file.report.bytes) : t(fallback);
  }
}

export function drawChart(pair, gzip) {
  const builds = [pair.base, pair.current].filter(Boolean);
  const available = builds.every(item => Number.isFinite(item.report.gzip));
  const compressed = gzip && available;
  $('gzip').disabled = !available;
  $('gzip').setAttribute('aria-pressed', compressed);
  $('raw').setAttribute('aria-pressed', !compressed);
  const field = compressed ? 'gzip' : 'bytes';
  const sizes = builds.map(item => item.report[field]);
  const delta = sizes[1] - sizes[0];
  const both = sizes.length === 2;
  $('sizeTitle').textContent = t(both ? 'delta' : 'only') + (compressed ? ' · ' + t('est') : '');
  $('delta').className = both && delta ? delta > 0 ? 'up' : 'down' : '';
  if (both) {
    const percent = (delta > 0 ? '+' : '') + (delta / sizes[0] * 100).toFixed(1) + '%';
    $('delta').replaceChildren(percent, node('strong', signed(delta) + ' B'));
  } else $('delta').textContent = bytes(sizes[0]);
  const largest = Math.max(...sizes);
  document.querySelector('.bars').replaceChildren(...builds.map(item => {
    const row = node('div',undefined,'metric');
    const track = node('span',undefined,'track');
    const bar = node('i');
    bar.style.width = 100 * item.report[field] / largest + '%';
    track.append(bar);
    row.append(item === pair.base ? 'A' : 'B',track,node('span',bytes(item.report[field]),'n'));
    return row;
  }));
}

export function counts(report) {
  return report.imports.length + ' ' + t(report.imports.length === 1 ? 'oneImport' : 'imports') + ' · ' +
    report.exports.length + ' ' + t(report.exports.length === 1 ? 'oneExport' : 'exports');
}

export function drawChecks(pair, diff) {
  const out = $('checks');
  out.replaceChildren();
  function check(text, status = '', detail) {
    const row = node('div',undefined,'check ' + status);
    row.append(node('span',status === 'warn' ? '!' : status ? 'i' : '✓','icon'),node('span',text));
    if (detail) row.append(node('div',detail));
    out.append(row);
  }
  if (diff) {
    const n = diff.changes.length;
    const breaking = diff.changes.filter(item => item.breaking).length;
    if (n) check(n + ' ' + t(n === 1 ? 'changedOne' : 'changed') + ' · ' + breaking + ' ' + t('breaking'), breaking ? 'warn' : 'note');
    else if (!diff.incomplete) check(t('same'));
    if (diff.incomplete) check(t('unknown'),'warn');
  }
  for (const [key, file] of Object.entries(pair)) {
    if (!file) continue;
    const {report} = file;
    const island = report.exports.some(item => item.name === 'bw_call');
    const problems = island ? islandProblems(report) : [];
    const text = !island ? 'generic' : problems.length ? 'fail' : 'pass';
    check((key === 'base' ? 'A' : 'B') + ' · ' + t(text) + ' · ' + counts(report),
      problems.length ? 'warn' : island ? '' : 'note', problems.map(shortName).join(' · '));
    if (report.warnings.length) check(t('partial'),'warn',report.warnings.join(' '));
  }
}

// Render a page at a time, even for huge symbol tables. Never parse names as HTML.
function table(headers, rows, classes, limit = 100) {
  const el = node('table');
  if (classes[0] === 'symbol') el.className = 'stack';
  const tr = el.createTHead().insertRow();
  headers.forEach((header,i) => tr.append(node('th',header,classes[i])));
  const body = el.createTBody();
  const more = node('button',t('more'),'btn');
  more.id = 'more';
  let index = 0;
  function append() {
    const end = Math.min(rows.length, index + limit);
    for (;index < end;index++) {
      const row = rows[index];
      const tr = body.insertRow();
      row.forEach((cell,i) => {
        const [value,cls] = Array.isArray(cell) ? cell : [cell,classes[i]];
        const td = node('td',shortName(String(value)),cls);
        td.dataset.label = headers[i];
        tr.append(td);
      });
    }
    if (index === rows.length) more.remove();
    else more.textContent = t('more') + ' (' + (rows.length - index) + ')';
  }
  more.onclick = append;
  $('result').replaceChildren(el,more);
  append();
}
function message(key) {
  $('result').replaceChildren(node('div',t(key),'empty'));
}
function deltaCell(n) {
  return [signed(n), 'num ' + (n > 0 ? 'positive' : n < 0 ? 'negative' : '')];
}
function sections(pair, diff) {
  const groups = new Map();
  for (const [i,item] of [pair.base,pair.current].entries()) {
    if (!item) continue;
    if (!item.report.sections.length) return message('partial');
    for (const s of item.report.sections) {
      const name = s.name + (s.label ? ' / ' + s.label : '');
      if (!groups.has(name)) groups.set(name, [0,0]);
      groups.get(name)[i] += s.bytes;
    }
  }
  const list = [...groups].sort((a,b) => Math.max(...b[1]) - Math.max(...a[1]));
  list.push([t('total'), [pair.base?.report.bytes || 0,pair.current?.report.bytes || 0]]);
  const cols = diff ? [t('section'),'A · ' + t('bytes'),'B · ' + t('bytes'),t('difference')] : [t('section'),t('bytes')];
  table(cols,list.map(([name,[a,b]]) => diff ? [name,number(a),number(b),deltaCell(b-a)] : [name,number(a+b)]),
    ['left','num','num','num']);
}

export function drawDetails(pair, diff, side, tab) {
  const report = pair[side].report;
  const types = tab === 'types', symbols = tab === 'symbols';
  $('tools').hidden = !(types || symbols);
  $('side').hidden = !diff;
  $('typesActions').hidden = !types;
  $('search').hidden = !symbols;
  $('stats').textContent = counts(report);
  $('result').scrollTop = $('result').scrollLeft = 0;
  $('footnote').textContent = t(({symbols:'fnNote',sections:'sNote',changes:'dNote',types:'typed'})[tab]);
  for (const btn of document.querySelectorAll('[data-side]')) btn.setAttribute('aria-pressed',btn.dataset.side === side);
  for (const btn of document.querySelectorAll('[data-tab]')) btn.setAttribute('aria-pressed',btn.dataset.tab === tab);
  if (types) {
    $('copy').textContent = t('copy');
    try {
      const code = typeDeclarations(report);
      $('result').replaceChildren(node('pre',code));
      $('copy').disabled = $('saveTypes').disabled = false;
      return code;
    } catch {
      $('copy').disabled = $('saveTypes').disabled = true;
      return message('typeFail');
    }
  }
  if (tab === 'sections') return sections(pair,diff);
  if (tab === 'changes') {
    if (!diff) return message('single');
    if (!diff.changes.length) return message(diff.incomplete ? 'partial' : 'noDiff');
    return table([t('name'),t('direction'),t('changesTitle'),t('before'),t('after')],
      diff.changes.map(item => [qualified(item),direction(item.direction),
        [t(item.change === 'changed' ? 'change' : item.change) + (item.breaking ? ' · ' + t('warning') : ''),item.breaking ? 'positive' : ''],
        item.before || '—',item.after || '—']),['symbol','api','api','signature','signature']);
  }
  const query = $('search').value.trim().toLowerCase();
  const rows = [];
  for (const dir of ['imports','exports']) {
    for (const item of report[dir]) {
      const signature = formatType(item);
      const name = qualified(item);
      if (query && ![name,item.kind,signature,direction(dir),dir].some(x => x.toLowerCase().includes(query))) continue;
      rows.push([name,[direction(dir),dir === 'imports' ? 'pill import' : 'pill'],item.kind,signature]);
    }
  }
  if (!rows.length) return message('nothing');
  table([t('name'),t('direction'),t('kind'),t('signature')],rows,['symbol','api','api','signature']);
}
