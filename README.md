# Blood Web Devtools

[简体中文](README.zh-CN.md) · [Browser demo source](index.html) · [Rebuild the example](docs/fixture.md)

Find out **why a Blood island failed to start, rebuilt its HTML, or got too big**. Check a static build in CI, then add one script in development to see the actual DOM patches. The browser panel has no dependencies and needs no browser extension.

![A real Blood counter alongside the page trace showing seven reused nodes and two 32-byte clicks](docs/demo.png)

Independent project for [anomalyco/blood-web](https://github.com/anomalyco/blood-web) v4. Tested with [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) and [blood-web 924c0d0](https://github.com/anomalyco/blood-web/tree/924c0d09f50ba3603a264d2f0c241122f460b25c). Both are experimental. No Blood compiler is required to inspect an existing build.

## Check your build

Use Node.js 20.19+ and install from the tagged GitHub source.

```sh
npm install -D https://github.com/Zhang-JiahangH/blood-web-devtools/archive/refs/tags/v0.1.0.tar.gz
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
| Set per-module raw and gzip budgets, in bytes | `npx blood-web-devtools *.wasm --max-bytes 150000 --max-gzip 60000` |
| Get machine-readable results | `npx blood-web-devtools --site ./dist --json` |
| Catch remounts or failed HTTP requests from an exported recording | `npx blood-web-devtools --trace blood-web-trace.json` |

Exit codes are `0` for a pass, `1` for a failed check and `2` for invalid arguments or unreadable site/report input. Remote assets are skipped with a warning. Size limits apply independently to each local module. Compression results can vary across Node versions.

- **Wasm checks** compile without instantiation. They check zero host imports and the expected kinds for `memory`, `bw_call`, `blood_alloc` and `blood_free`. A pass does not validate function signatures, behavior, or runtime version compatibility. Use this on blood-web browser islands only.
- **Static checks** read actual HTML. They cannot see JS-created roots, custom bundler mappings or server rewrites. They recognize standard boot/tap filenames and declared motion, host and net chunks. They fail when no static island is found. Use the browser panel for dynamic sites.
- **Trace checks** expect a recording started before hydration. They fail for missing hydration, eager islands still waiting, reported markup issues, remounts or failed HTTP responses. Waiting lazy islands are allowed.

## Inspect a running page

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

Open [localhost:4173](http://127.0.0.1:4173/). The checked-in demo needs only Node. Run `npm run offline` to generate a self-contained `test-results/offline.html`. The [counter](demo/vendor/counter/counter.blood) runs inside Wasm. Switch between matching markup, an empty root, and an intentional mismatch. The last mode triggers an expected warning from blood-web.

For development run `npm ci`, `npm run build`, `npm test` and `npm run test:browser`. The last command uses installed Chrome or the executable specified in `CHROME_PATH`. The [CI workflow](.github/workflows/check.yml) exercises both the CLI and browser panel.

## Data and licensing

The panel enables the framework's development trace flag. Other listeners on the page can observe the framework's original events. The panel keeps counts, timestamps, sanitized event categories and island names in memory. Its JSON omits request URLs, response previews, SSE payloads, props, DOM text and compiler messages. Use development data and check island names before sharing. It sends no telemetry.

[MIT](LICENSE). The demo runtime and Blood counter are [MIT-licensed by Anomaly](demo/vendor/LICENSE).
