// The JS engine validates syntax and supplies symbol names. We only decode
// metadata, never instantiate the module, resolve imports or run a start function.
const sectionNames = ['Custom','Type','Import','Function','Table','Memory','Global',
  'Export','Start','Element','Code','Data','Data count','Tag'];
const valueTypes = new Map([[0x7f,'i32'],[0x7e,'i64'],[0x7d,'f32'],[0x7c,'f64'],
  [0x7b,'v128'],[0x70,'funcref'],[0x6f,'externref']]);
const expectedFunctions = new Map([
  ['bw_call', '(i32, i64, i32, i32, i32, i32, i32) -> i64'],
  ['blood_alloc','(i32, i32) -> i32'],
  ['blood_free','(i32, i32) -> void'],
]);

class Unsupported extends Error {}

class Reader {
  constructor(bytes) {
    this.buf = bytes;
    this.pos = 0;
  }
  byte() {
    if (this.pos >= this.buf.length) throw new Unsupported('Truncated metadata');
    return this.buf[this.pos++];
  }
  take(n) {
    if (this.pos + n > this.buf.length) throw new Unsupported('Truncated section');
    const start = this.pos;
    this.pos += n;
    return this.buf.subarray(start, this.pos);
  }
  uint() {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const b = this.byte();
      value += (b & 127) * 2 ** shift;
      if (b < 128 && value <= 0xffffffff) return value;
    }
    throw new Unsupported('Unsupported integer');
  }
  count(max = 100000) {
    const n = this.uint();
    if (n > max) throw new Unsupported('Metadata exceeds the inspection limit');
    return n;
  }
  type() {
    const value = valueTypes.get(this.byte());
    if (!value) throw new Unsupported('Unsupported reference or value type');
    return value;
  }
  signature() {
    if (this.byte() !== 0x60) throw new Unsupported('Recursive or GC types require a different decoder');
    const params = Array.from({length:this.count(1024)}, () => this.type());
    const results = Array.from({length:this.count(1024)}, () => this.type());
    return {params, results};
  }
  limits() {
    const flags = this.uint();
    if ((flags & ~3) !== 0) throw new Unsupported('Only 32-bit memory and table limits are decoded');
    const min = this.uint();
    const max = flags & 1 ? this.uint() : null;
    return {min, max, shared:Boolean(flags & 2)};
  }
  // Only skip the known immediates in a validated initializer. Unknown
  // expressions must never shift the index of a following exported global.
  initializer() {
    while (true) {
      const op = this.byte();
      if (op === 0x0b) return;
      if ([0x23,0x41,0x42,0xd0,0xd2].includes(op)) {
        while (this.byte() & 128) { /* signed or unsigned LEB */ }
      } else if (op === 0x43) this.take(4);
      else if (op === 0x44) this.take(8);
      else if (op === 0xfd && this.uint() === 12) this.take(16);
      else if (![0x6a,0x6b,0x6c,0x7c,0x7d,0x7e].includes(op)) throw new Unsupported('Unknown initializer expression');
    }
  }
}

function indexSections(bytes) {
  const r = new Reader(bytes);
  r.take(8);
  const sections = [{id:-1, name:'Header', offset:0, bytes:8}];
  const content = new Map();
  while (r.pos < bytes.length) {
    if (sections.length > 10000) throw new Unsupported('Too many sections');
    const offset = r.pos;
    const id = r.byte();
    const payload = r.take(r.uint());
    const section = {id, name:sectionNames[id] || 'Other', offset, bytes:r.pos - offset};
    if (id === 0) {
      const custom = new Reader(payload);
      const name = custom.take(custom.uint());
      section.label = new TextDecoder().decode(name.subarray(0,128));
    } else {
      content.set(id, new Reader(payload));
    }
    sections.push(section);
  }
  return {sections, content};
}

function metadata(content, imports, exports) {
  const types = [], functions = [], memories = [], tables = [], globals = [], tags = [];
  const each = (id, read, max) => {
    const r = content.get(id);
    if (!r) return;
    const n = r.count(max);
    for (let i = 0; i < n; i++) read(r,i);
    if (r.pos !== r.buf.length) throw new Unsupported('Unknown section encoding');
  };
  each(1, r => types.push(r.signature()));
  each(2, (r,i) => {
    r.take(r.uint()); // module and field names are provided by the engine
    r.take(r.uint());
    const item = imports[i];
    switch (r.byte()) {
      case 0: {
        item.signature = types[r.uint()];
        functions.push(item.signature);
        break;
      }
      case 1: item.table = {element:r.type(), ...r.limits()}; tables.push(item.table); break;
      case 2: item.memory = r.limits(); memories.push(item.memory); break;
      case 3: item.global = {type:r.type(), mutable:Boolean(r.byte())}; globals.push(item.global); break;
      case 4: r.byte(); item.tag = types[r.uint()]; tags.push(item.tag); break;
      default: throw new Unsupported('Unsupported import encoding');
    }
  }, 20000);
  // Function indices start with imported functions, excluding all other imports.
  each(3, r => functions.push(types[r.uint()]), 1000000);
  if (exports.some(e => e.kind === 'table')) each(4, r => tables.push({element:r.type(), ...r.limits()}));
  each(5, r => memories.push(r.limits()));
  if (exports.some(e => e.kind === 'tag')) each(13, r => { r.byte(); tags.push(types[r.uint()]); });
  if (exports.some(e => e.kind === 'global')) each(6, r => {
    globals.push({type:r.type(),mutable:Boolean(r.byte())});
    r.initializer();
  });
  each(7, (r,i) => {
    r.take(r.uint());
    const kind = r.byte(), index = r.uint();
    if (kind === 0) exports[i].signature = functions[index];
    if (kind === 1) exports[i].table = tables[index];
    if (kind === 2) exports[i].memory = memories[index];
    if (kind === 3) exports[i].global = globals[index];
    if (kind === 4) exports[i].tag = tags[index];
  }, 20000);
  const field = {function:'signature',global:'global',memory:'memory',table:'table',tag:'tag'};
  if ([...imports, ...exports].some(i => !i[field[i.kind]])) {
    throw new Unsupported('Incomplete interface metadata');
  }
}

export function formatType(item) {
  const sig = item.signature || item.tag;
  if (sig) {
    const {params,results} = sig;
    const returns = results.length > 1 ? '(' + results.join(', ') + ')' : results[0] || 'void';
    return '(' + params.join(', ') + ') -> ' + returns;
  }
  if (item.global) return (item.global.mutable ? 'mut ' : '') + item.global.type;
  const limits = item.memory || item.table;
  if (limits) {
    const unit = item.memory ? 'pages' : limits.element;
    return (limits.shared ? 'shared ' : '') + limits.min + '..' + (limits.max ?? '*') + ' ' + unit;
  }
  return item.kind;
}

export function inspectWasm(input) {
  const bytes = ArrayBuffer.isView(input)
    ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
    : new Uint8Array(input);
  const result = {bytes:bytes.byteLength, valid:false, imports:[], exports:[], sections:[], warnings:[]};
  let compiled;
  try {
    compiled = new WebAssembly.Module(bytes);
  } catch (err) {
    if (!(err instanceof WebAssembly.CompileError)) throw err;
    return result;
  }
  result.valid = true;
  result.imports = WebAssembly.Module.imports(compiled);
  result.exports = WebAssembly.Module.exports(compiled);
  try {
    const {sections,content} = indexSections(bytes);
    result.sections = sections;
    metadata(content, result.imports, result.exports);
  } catch (err) {
    if (!(err instanceof Unsupported)) throw err;
    result.warnings.push(err.message + '. Signature inspection is incomplete.');
  }
  return result;
}

export function islandProblems(report) {
  if (!report.valid) return ['Invalid Wasm for this engine'];
  const problems = [];
  if (report.imports.length) problems.push('Expected zero host imports, found ' + report.imports.length);
  const exports = new Map(report.exports.map(e => [e.name,e]));
  const memory = exports.get('memory');
  if (memory?.kind !== 'memory') problems.push('Missing memory export: memory');
  else if (!memory.memory || memory.memory.shared) problems.push('Expected unshared 32-bit memory');
  for (const [name, expected] of expectedFunctions) {
    const item = exports.get(name);
    if (item?.kind !== 'function') problems.push('Missing function export: ' + name);
    else if (!item.signature) problems.push('Cannot verify function signature: ' + name);
    else if (formatType(item) !== expected) problems.push(name + ' expects ' + expected + ', found ' + formatType(item));
  }
  const init = exports.get('__wasm_call_ctors');
  if (init && (init.kind !== 'function' || formatType(init) !== '() -> void')) {
    problems.push('__wasm_call_ctors must be () -> void when present');
  }
  return problems;
}
