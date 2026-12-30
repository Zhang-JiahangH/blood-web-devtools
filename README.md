# Blood Web Devtools

[Open the Wasm inspector](https://zhang-jiahangh.github.io/blood-web-devtools/) · [Run the counters](https://zhang-jiahangh.github.io/blood-web-devtools/hydration.html) · [Offline downloads](https://github.com/Zhang-JiahangH/blood-web-devtools/releases/latest) · [简体中文](README.zh-CN.md)

**Will your JavaScript still work with the new Wasm build?** Drop two files into the inspector to see changed signatures, new host imports and the byte cost of each section. Download raw TypeScript declarations or use the same checks in CI. For blood-web islands, add one script to see which HTML survived hydration.

![Two real Blood modules with the same host interface and 59,698 bytes of size difference](docs/inspector.png)

Independent project for [anomalyco/blood-web](https://github.com/anomalyco/blood-web) v4. Tested with [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) and [blood-web 924c0d0](https://github.com/anomalyco/blood-web/tree/924c0d09f50ba3603a264d2f0c241122f460b25c). Both are experimental. No Blood compiler is required to inspect an existing build.

## Try it in a minute

[Try a breaking change](https://zhang-jiahangh.github.io/blood-web-devtools/?example=bigint&lang=en). Two real Blood builds differ by just 6 bytes. Both export `duration_ms`, but the new one takes `bigint` values. See the changed parameter and return types in **Changes**. The [JS example](docs/interop.md#same-export-different-js-call) shows why the old call fails.

1. Open the [inspector](https://zhang-jiahangh.github.io/blood-web-devtools/). The two included Blood counters export the same six symbols. In **Sections**, the Code section goes from 76,766 to 18,577 bytes. These are two different implementations. The size difference is specific to these builds.
2. In **TypeScript**, find the second argument to `bw_call`. Its `i64` handle needs a JavaScript `bigint` such as `0n`. Copy or download the declarations.
3. Choose **Open Wasm** for one or two files, or replace A or B individually. The first file is the baseline. Switch to **Changes** to check the new host requirements.

The inspector runs in a local Worker and has no upload endpoint. It compiles core modules without instantiating them. It accepts up to 32 MiB per file and limits metadata and processing time. JSON reports contain symbols and section names but omit filenames and raw binaries. Check names before sharing. For offline use, save [blood-wasm-inspector.html](https://github.com/Zhang-JiahangH/blood-web-devtools/releases/latest/download/blood-wasm-inspector.html) and open it directly.

## Check your build

Use Node.js 20.19+ and install from the tagged GitHub source.

```sh
npm install -D https://github.com/Zhang-JiahangH/blood-web-devtools/releases/download/v0.2.1/blood-web-devtools-0.2.1.tgz
npx blood-web-devtools --site ./dist --max-gzip 40000
```

Point `--site` at the directory served as `/`. The checker parses HTML, resolves local URLs including `<base href>`, checks island attributes and identifies missing Wasm or known runtime assets. It checks each referenced local Wasm file once. A failure looks like this.

```text
FAIL  "demo/index.html"  1 island(s)
      Line 12 · counter · Wasm not found inside site root. Check data-bw-src.
```

| What you need | Command |
| --- | --- |
| Check a single built island | `npx blood-web-devtools counter.wasm` |
| Inspect a general Wasm module with JS imports | `npx blood-web-devtools --module sheet.wasm --json` |
| Catch an interface regression or growth over 1 KiB | `npx blood-web-devtools --compare old.wasm new.wasm --max-increase 1024` |
| Compare two standalone modules | `npx blood-web-devtools --module --compare a.wasm b.wasm` |
| Generate raw import/export types | `npx blood-web-devtools --types sheet.wasm > sheet.d.ts` |
| Set per-module raw and gzip budgets, in bytes | `npx blood-web-devtools *.wasm --max-bytes 150000 --max-gzip 60000` |
| Get machine-readable results | `npx blood-web-devtools --site ./dist --json` |
| Catch remounts or failed HTTP requests from an exported recording | `npx blood-web-devtools --trace blood-web-trace.json` |

Exit codes are `0` for a pass, `1` for a failed check and `2` for invalid arguments or unreadable site/report input. Remote assets are skipped with a warning. Size limits apply independently to each local module. Compression results can vary across Node versions.

- **Island checks** require zero host imports, unshared 32-bit `memory` and the v4 function signatures of `bw_call`, `blood_alloc`, `blood_free` and optional `__wasm_call_ctors`. Use `--module` for other core modules. Browser gzip is an estimate. The CLI uses level 9.
- **Comparison** fails for added or changed imports, removed or changed exports, incomplete metadata or an exceeded budget. An added export or removed import is reported but allowed. Names, kinds, function and tag signatures, memory/table limits and global types are compared. Recursive types, some reference types, memory64 and some initializers are outside the decoder's scope. Changes are conservative review signals. Matching types alone cannot prove behavior or runtime compatibility.
- **Declarations** describe the Wasm boundary. `i32` could be a pointer, length, flag or number. Check ownership and signedness in the source. Unsupported types fail explicitly. See the [JS integration example](docs/interop.md).
- **Static checks** read actual HTML. They cannot see JS-created roots, custom bundler mappings or server rewrites. They recognize standard boot/tap filenames and declared motion, host and net chunks. They fail when no static island is found. Use the browser panel for dynamic sites.
- **Trace checks** expect a recording started before hydration. They fail for missing hydration, eager islands still waiting, reported markup issues, remounts or failed HTTP responses. Waiting lazy islands are allowed.

## Inspect a running page

![A live Blood counter, seven reused nodes and two 32-byte click patches](docs/demo.png)

Copy [the single script](dist/blood-web-devtools.js) to your dev server, or use the tagged package.

```sh
cp node_modules/blood-web-devtools/dist/blood-web-devtools.js ./public/
```

Load it **before** your normal trace-enabled boot module. Keep both scripts out of static pages that have no interactive islands.

```html
<script src="/blood-web-devtools.js"></script>
<script type="module" src="/blood-boot.min.js"></script>
```

The panel floats by default. To dock it inside your development layout, add `<div data-bw-devtools-panel></div>` outside the island roots. Choose **Locate** to highlight a root, **Pause** to stop recording, or **Export** to download the latest 200 normalized events and running totals.

| What you see | What to check |
| --- | --- |
| `adopt` and reused nodes | The runtime matched the initial DOM to the Blood view. |
| `mount` and new nodes | The root started empty. This is expected for client rendering. |
| `remount` | Compare the server's node order, whitespace and initial props with the first client view. |
| Ready with an empty trace | Check script order. The production and slots-pure builds strip the trace hook. |
| Waiting | Check `data-bw-boot` and the Wasm response. The panel can show HTTP failures when Resource Timing exposes the status. |

**Patch ops** counts operations in the binary patch stream across the page. The runtime omits island IDs from these events. Some internal frame/layout operations are quiet. **Reused** counts adopted nodes on hydration. **Last Wasm** shows the runtime's last reported content length or buffer size. It may be compressed or unavailable. Use the CLI for raw file sizes.

## Automate a browser test

Capture from your existing Playwright suite after the expected islands are ready.

```js
import {writeFile} from 'node:fs/promises';

await page.locator('[data-bw-island="counter"][data-bw-hydrated="1"]').waitFor();
const trace = await page.evaluate(() => window.BloodWebDevtools.snapshot());
await writeFile('blood-web-trace.json', JSON.stringify(trace));
```

Run `npx blood-web-devtools --trace blood-web-trace.json` in CI. The in-page API also exposes `pause(true)`, `pause(false)`, `clear()`, `open()`, `close()` and `destroy()`. Clearing resets the recording, including its hydration counters.

## Try the real counter

```sh
git clone https://github.com/Zhang-JiahangH/blood-web-devtools.git
cd blood-web-devtools
npm run demo
```

Open [the inspector](http://127.0.0.1:4173/) or [the hydration lab](http://127.0.0.1:4173/hydration.html). The checked-in demo needs only Node. Run `npm run offline` to generate `test-results/offline.html` and `test-results/blood-wasm-inspector.html`. Both the [VDOM counter](demo/vendor/counter/counter.blood) and [slots counter](demo/vendor/slots-counter/slots_counter.blood) run in Wasm. Switch between matching markup, an empty root and an intentional mismatch. The last mode triggers an expected warning from blood-web. [Build details](docs/fixture.md).

For development run `npm ci`, `npm run build`, `npm test` and `npm run test:browser`. The last command defaults to installed Chrome or the executable specified in `CHROME_PATH`. [CI](.github/workflows/check.yml) also runs the browser suite in Playwright Firefox. To test a second engine locally, install just that engine and select it with `BLOOD_BROWSER`. Substitute `webkit` for `firefox` in both lines to test WebKit.

```sh
./node_modules/.bin/playwright-core install firefox
BLOOD_BROWSER=firefox npm run test:browser
```

## Data and licensing

The panel enables the framework's development trace flag. Other listeners on the page can observe the framework's original events. The panel keeps counts, timestamps, sanitized event categories and island names in memory. Its JSON omits request URLs, response previews, SSE payloads, props, DOM text and compiler messages. Use development data and check island names before sharing. It sends no telemetry.

[MIT](LICENSE). The demo runtime and Blood counter are [MIT-licensed by Anomaly](demo/vendor/LICENSE).
