# From a Wasm file to a JS call

## Check the boundary before executing a module

From a checkout of this project, run the following commands. Static checks and declaration generation do not instantiate the input.

```sh
node cli.js --compare demo/vendor/counter.wasm demo/vendor/slots-counter.wasm --max-increase 0
node cli.js --types demo/vendor/counter.wasm > counter.d.ts
```

The second parameter of `bw_call` is a 64-bit handle. The result is also a 64-bit value. Passing a JS number for that handle would throw at the Wasm boundary. A generated type makes the mistake visible at compile time.

## Call the included counter

Only instantiate a module you trust. Instantiation can run its start function. Here we use the [known fixture](fixture.md) with no host imports. Save the following in `use.ts` next to the generated `counter.d.ts`.

```ts
import type {WasmExports, WasmImports} from './counter';

export function open(bytes: Uint8Array<ArrayBuffer>): bigint {
  const module = new WebAssembly.Module(bytes);
  const imports: WasmImports = {};
  const instance = new WebAssembly.Instance(module, imports);
  const e = instance.exports as WasmExports;
  e.__wasm_call_ctors();
  return e.bw_call(0, 0n, 0, 0, 0, 0, 0);
}
```

This is a one-shot INIT probe. It discards the instance after the call. For a real UI, let blood-web own the instance, handles, buffers and DOM patches. [The test](../test/types.test.js) compiles the example with TypeScript, checks that a numeric handle is rejected and calls INIT on the actual module.

## Inspect a standalone module

For a Blood library that calls JavaScript, use `--module` to allow host imports. Run `--types` to see the required import namespaces and exported functions. Pointer-length pairs are lowered to numbers. Use the original Blood signature to recover their meaning.

```sh
node cli.js --module sheet.wasm --json
node cli.js --types sheet.wasm > sheet.d.ts
```

A typical callback receiving a UTF-8 slice reads the current memory buffer on every invocation. A Wasm allocation may have grown memory since the last call.

```js
const utf8 = new TextDecoder('utf-8', {fatal:true});
function readCell(memory, ptr, length) {
  const bytes = new Uint8Array(memory.buffer, ptr >>> 0, length >>> 0);
  return utf8.decode(bytes);
}
```

Copy or decode borrowed data before returning the callback. Use the allocator and release protocol of that specific library. Neither the lifetime of a slice nor the signedness of an integer is encoded in a core Wasm function type.
