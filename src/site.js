import {readFile, readdir, realpath, stat} from 'node:fs/promises';
import path from 'node:path';
import {parse} from 'parse5';
import {checkIsland} from './check.js';
import {describeIsland} from './recorder.js';

const origin = 'https://blood-site.invalid';
const relative = (dir, file) => path.relative(dir, file).split(path.sep).join('/');

async function* pages(dir) {
  for (const entry of await readdir(dir, {withFileTypes:true})) {
    if (['.git', 'node_modules'].includes(entry.name)) continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* pages(file);
    if (entry.isFile() && /\.html?$/i.test(entry.name)) yield file;
  }
}

function tags(source) {
  const tree = parse(source, {sourceCodeLocationInfo:true});
  const stack = [tree], found = [];
  while (stack.length) {
    const node = stack.pop();
    if (node.attrs) {
      const values = new Map(node.attrs.map(a => [a.name, a.value]));
      if (values.has('data-bw-island') || node.tagName === 'script' || node.tagName === 'base') {
        found.push({tag:node.tagName, line:node.sourceCodeLocation?.startLine, getAttribute: k => values.get(k)});
      }
    }
    // An inert <template> has a separate .content subtree. Leave it alone.
    if (node.childNodes) for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
  }
  return found;
}

async function localFile(dir, url) {
  const name = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  if (!name || name.includes('\\') || name.includes('\0') || name.split('/').includes('..')) throw new Error();
  const resolved = await realpath(path.join(dir, name));
  const rel = path.relative(dir, resolved);
  if (rel.startsWith('..' + path.sep) || rel === '..' || path.isAbsolute(rel)) throw new Error();
  if (!(await stat(resolved)).isFile()) throw new Error();
  return resolved;
}

export async function checkSite(directory, limits) {
  const root = await realpath(directory);
  const modules = new Map(), reports = [];
  let total = 0;
  for await (const page of pages(root)) {
    const file = relative(root, page);
    const elements = tags(await readFile(page, 'utf8'));
    const base = elements.find(t => t.tag === 'base' && t.getAttribute('href') !== undefined);
    const problems = [], warnings = [];
    let originURL = new URL('/' + file.split('/').map(encodeURIComponent).join('/'), origin);
    if (base) {
      try { originURL = new URL(base.getAttribute('href'), originURL); }
      catch { problems.push('Invalid base URL'); }
    }
    const islands = elements.filter(t => t.getAttribute('data-bw-island') !== undefined);
    total += islands.length;
    const features = new Set();
    for (const island of islands) {
      const desc = describeIsland(island);
      const label = 'Line ' + island.line + ' · ' + desc.name + ' · ';
      problems.push(...desc.issues.map(msg => label + msg));
      for (const f of (island.getAttribute('data-bw-feat') || '').split(',')) {
        if (['motion','host','net'].includes(f.trim())) features.add(f.trim());
      }
      const src = island.getAttribute('data-bw-src');
      if (!src?.trim()) continue;
      try {
        const url = new URL(src, originURL);
        if (url.origin !== origin) { warnings.push(label + 'Skipped non-local Wasm'); continue; }
        const wasm = await localFile(root, url);
        if (!modules.has(wasm)) {
          modules.set(wasm, {file:relative(root, wasm), ...checkIsland(await readFile(wasm), limits), usedBy:[]});
        }
        modules.get(wasm).usedBy.push(file + ':' + island.line);
      } catch {
        problems.push(label + 'Wasm not found inside site root. Check data-bw-src.');
      }
    }
    for (const script of elements.filter(e => e.tag === 'script')) {
      const src = script.getAttribute('src');
      if (!src) continue;
      let url;
      try { url = new URL(src, originURL); } catch { continue; }
      const match = url.pathname.match(/\/blood-(boot(?:-prod|-slots-pure)?|tap)(\.min)?\.js$/);
      if (!match) continue;
      const label = 'Line ' + script.line + ' · ';
      if (url.origin !== origin) { warnings.push(label + 'Skipped non-local runtime'); continue; }
      const assets = [url];
      if (match[1] !== 'tap') {
        for (const name of features) assets.push(new URL('blood-' + name + (match[2] || '') + '.js',url));
      }
      for (const asset of assets) {
        try { await localFile(root, asset); }
        catch { problems.push(label + 'Missing runtime file ' + asset.pathname.split('/').pop()); }
      }
    }
    if (islands.length || problems.length || warnings.length) {
      reports.push({file, islands:islands.length, problems, warnings, ok:!problems.length});
    }
  }
  if (!total) reports.push({file:directory, ok:false, problems:['No static [data-bw-island] roots found']});
  return [...reports,...modules.values()];
}
