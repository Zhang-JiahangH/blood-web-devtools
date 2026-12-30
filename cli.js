#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {checkIsland} from './src/check.js';
import {checkReport} from './src/report.js';

const usage = [
  'Usage: blood-web-devtools [options] island.wasm [...]',
  '       blood-web-devtools [options] --site OUTPUT_DIRECTORY',
  '       blood-web-devtools [--json] --trace SNAPSHOT.json',
  'Options: --json  --max-gzip BYTES  --max-bytes BYTES  --help',
].join('\n');

function budget(n) {
  if (n === undefined) return;
  if (!/^\d+$/.test(n) || !Number.isSafeInteger(Number(n))) throw new Error('Expected a budget in whole bytes');
  return Number(n);
}

async function main() {
  const {values, positionals} = parseArgs({allowPositionals: true, options: {
    'max-gzip': {type: 'string'}, 'max-bytes': {type: 'string'}, json: {type: 'boolean'},
    site: {type: 'string'}, trace: {type:'string'},
    help: {type: 'boolean', short: 'h'},
  }});
  if (values.help) { console.log(usage); return; }
  if (Number(!!values.site) + Number(!!values.trace) + Number(!!positionals.length) !== 1) {
    throw new Error('Choose a site, trace or one or more Wasm files');
  }
  const limits = {maxGzip: budget(values['max-gzip']), maxBytes: budget(values['max-bytes'])};
  const results = [];
  if (values.site) {
    const {checkSite} = await import('./src/site.js');
    results.push(...await checkSite(values.site, limits));
  }
  if (values.trace) {
    if (limits.maxBytes !== undefined || limits.maxGzip !== undefined) throw new Error('Size limits require Wasm files or a site');
    results.push({file:values.trace, ...checkReport(JSON.parse(await readFile(values.trace,'utf8')))});
  }
  for (const file of positionals) {
    try {
      results.push({file, ...checkIsland(await readFile(file), limits)});
    } catch (e) {
      results.push({file, ok: false, problems: [e.code || 'Could not read or inspect module']});
    }
  }
  if (values.json) console.log(JSON.stringify(results, null, 2));
  else for (const r of results) {
    const sizes = r.bytes === undefined ? '' : '  ' + r.bytes + ' B raw · ' + r.gzip + ' B gzip · ' + r.brotli + ' B br';
    const meta = r.islands !== undefined ? '  ' + r.islands + ' island(s)' : r.events !== undefined ? '  ' + r.events + ' events' : '';
    console.log((!r.ok ? 'FAIL  ' : r.warnings?.length ? 'WARN  ' : 'PASS  ') + JSON.stringify(r.file) + sizes + meta);
    for (const warning of r.warnings || []) console.log('      ' + warning);
    for (const problem of r.problems) console.log('      ' + problem);
    if (!r.ok && r.usedBy) console.log('      Used by ' + r.usedBy.map(p => JSON.stringify(p)).join(', '));
  }
  if (results.some(r => !r.ok)) process.exitCode = 1;
}

main().catch(e => { console.error(e.message + '\n' + usage); process.exitCode = 2; });
