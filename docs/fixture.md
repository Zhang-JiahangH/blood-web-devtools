# Rebuild the Blood fixtures

The demo contains the MIT-licensed [counter](https://github.com/anomalyco/blood-web/tree/924c0d09f50ba3603a264d2f0c241122f460b25c/examples/counter) and [slots-counter](https://github.com/anomalyco/blood-web/tree/924c0d09f50ba3603a264d2f0c241122f460b25c/examples/slots-counter) sources from anomalyco/blood-web, their compiled modules and the matching browser assets. The demo uses hand-authored matching markup to exercise DOM adoption. It has no running SSR server.

Use [Blood v0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28), Wasm-capable Clang and wasm-ld. Run these commands from this project's root with a fresh checkout location.

```sh
out="$PWD/demo/vendor"
dir="$(mktemp -d)"
git clone https://github.com/anomalyco/blood-web.git "$dir/web"
cd "$dir/web"
git checkout 924c0d09f50ba3603a264d2f0c241122f460b25c
blood build counter.bw_call -o "$out/counter.wasm" --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
blood build slots_counter.bw_call -o "$out/slots-counter.wasm" --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
cp js/blood-boot.min.js js/blood-motion.min.js js/blood-net.min.js js/blood-host.min.js "$out/"
cp LICENSE "$out/LICENSE"
cp examples/counter/*.blood "$out/counter/"
cp examples/slots-counter/*.blood "$out/slots-counter/"
```

The checked-in artifacts were built on macOS arm64 with WASI SDK 35.0 and the same compiler flags. For an offline build, copy the two example directories and `pkg/web` including its `slots` subdirectory into a workspace with `motion` and `verify` from [Blood v0.0.28](https://github.com/anomalyco/blood/tree/c3b7430d145ebedb7248e0b92a86780d14c8c211/pkg). The resulting `workspace.blood` used here is below. Changes in toolchain or linker can change the binaries. Run `npm run build` and update the pinned size tests after replacing either fixture.

```blood
Workspace {
    toolchain: "0.0.28"
    members: ["motion", "verify", "web", "web/slots", "counter", "slots-counter"]
}
```

## VDOM counter

- Raw module size is 78,991 bytes.
- SHA-256 is `5170d0c863ee78481b311eb4051661d6ab963d3ffa000749de1e44918990c4f6`.
- The tested browser was Chrome 159. A matching root adopted 7 nodes and created 0. Empty markup produced 7 new nodes. A wrong tag produced a remount. The sampled increment emitted one 32-byte patch with one operation.

## Slots counter

- Raw module size is 19,293 bytes.
- SHA-256 is `0275a0219b1a5832e4aa9fa173803a5c1e2722c0b3e6c8cd0f577537adf7376a`.
- With matching HTML the runtime recorded one adopted template and zero created nodes. Empty markup created one template. A wrong tag caused a remount. The two implementations count operations at different levels.

These measurements describe the examples only. Inspect the source of the [runtime](https://github.com/anomalyco/blood-web/blob/924c0d09f50ba3603a264d2f0c241122f460b25c/js/blood-core.js) and [network events](https://github.com/anomalyco/blood-web/blob/924c0d09f50ba3603a264d2f0c241122f460b25c/js/blood-net.js) when updating the integration.

## Compatibility check

Recompiling both counters from [blood-web 35f0f90](https://github.com/anomalyco/blood-web/tree/35f0f90ccf02c1cb8af679c9c0a38637caad9256) with the same toolchain yielded the same two SHA-256 values. Replacing the boot, host, motion and net chunks in an isolated copy of this demo passed the Chrome hydration tests for matching, blank and mismatched HTML. This checks the two examples only. The published demo remains pinned to 924c0d0.
