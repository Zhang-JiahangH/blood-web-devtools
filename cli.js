#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {checkChange, checkModule, inspectWasm, typeDeclarations} from './src/check.js';
import {checkReport} from './src/report.js';

const usage = [
  'Usage: blood-web-devtools [options] island.wasm [...]',
  '       blood-web-devtools [options] --compare BEFORE.wasm AFTER.wasm [--max-increase BYTES]',
  '       blood-web-devtools --types FILE.wasm > module.d.ts',
  '       blood-web-devtools [options] --site OUTPUT_DIRECTORY',
  '       blood-web-devtools [--json] --trace SNAPSHOT.json',
  'Options: --module (general Wasm)  --json  --max-gzip BYTES  --max-bytes BYTES  --help',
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
    module: {type:'boolean'}, compare: {type:'boolean'}, types: {type:'boolean'},
    'max-increase': {type:'string'},
    help: {type: 'boolean', short: 'h'},
  }});
  if (values.help) { console.log(usage); return; }
  if (values.types) {
    if (positionals.length !== 1 || Object.keys(values).length !== 1) throw new Error('--types takes one Wasm file and no other options');
    process.stdout.write(typeDeclarations(inspectWasm(await readFile(positionals[0]))));
    return;
  }
  if ((values.site || values.trace) && (values.module || values.compare)) throw new Error('Use --module or --compare with Wasm files only');
  if (values.compare && positionals.length !== 2) throw new Error('Provide a baseline and a candidate for --compare');
  if (!values.compare && values['max-increase'] !== undefined) throw new Error('--max-increase needs --compare');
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
  const options = {...limits, island:!values.module};
  if (values.compare) {
    const [baseline,file] = positionals;
    const inputs = await Promise.all(positionals.map(p => readFile(p)));
    const maxIncrease = budget(values['max-increase']);
    results.push({file,baseline,...checkChange(...inputs, {...options,maxIncrease})});
  }
  for (const file of values.compare ? [] : positionals) {
    try {
      results.push({file, ...checkModule(await readFile(file), options)});
    } catch (e) {
      results.push({file, ok: false, problems: [e.code || 'Could not read or inspect module']});
    }
  }
  if (values.json) console.log(JSON.stringify(results, null, 2));
  else for (const r of results) {
    const sizes = r.bytes === undefined ? '' : '  ' + r.bytes + ' B raw · ' + r.gzip + ' B gzip · ' + r.brotli + ' B br';
    const meta = r.islands !== undefined ? '  ' + r.islands + ' island(s)' : r.events !== undefined ? '  ' + r.events + ' events' : '';
    console.log((!r.ok ? 'FAIL  ' : r.warnings?.length ? 'WARN  ' : 'PASS  ') + JSON.stringify(r.file) + sizes + meta);
    if (r.diff) {
      const signed = n => (n > 0 ? '+' : '') + n;
      console.log('      vs ' + JSON.stringify(r.baseline) + '  ' + signed(r.diff.bytes) + ' B raw · ' + signed(r.diff.gzip) + ' B gzip · ' + r.diff.changes.length + ' interface change(s)');
      for (const c of r.diff.changes.filter(c => !c.breaking)) console.log('      ' + c.change + ' ' + c.direction.slice(0,-1) + ' ' + JSON.stringify(c.name));
    }
    for (const warning of r.warnings || []) console.log('      ' + warning);
    for (const problem of r.problems) console.log('      ' + problem);
    if (!r.ok && r.usedBy) console.log('      Used by ' + r.usedBy.map(p => JSON.stringify(p)).join(', '));
  }
  if (results.some(r => !r.ok)) process.exitCode = 1;
}

main().catch(e => { console.error(e.message + '\n' + usage); process.exitCode = 2; });
