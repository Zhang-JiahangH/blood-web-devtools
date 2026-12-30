# Rebuild the Blood fixture

The demo contains the MIT-licensed counter source from [anomalyco/blood-web](https://github.com/anomalyco/blood-web/tree/924c0d09f50ba3603a264d2f0c241122f460b25c/examples/counter), its compiled module and the matching browser assets. The demo uses hand-authored matching markup to exercise DOM adoption. It has no running SSR server.

Use [Blood v0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28), Wasm-capable Clang and wasm-ld. Run these commands from this project's root with a fresh checkout location.

```sh
out="$PWD/demo/vendor"
dir="$(mktemp -d)"
git clone https://github.com/anomalyco/blood-web.git "$dir/web"
cd "$dir/web"
git checkout 924c0d09f50ba3603a264d2f0c241122f460b25c
blood build counter.bw_call -o "$out/counter.wasm" --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
cp js/blood-boot.min.js js/blood-motion.min.js js/blood-net.min.js js/blood-host.min.js "$out/"
cp LICENSE "$out/LICENSE"
cp examples/counter/*.blood "$out/counter/"
```

The checked-in artifact was built on macOS arm64 with WASI SDK 35.0 and the same compiler flags. The build used a local workspace containing the upstream counter, web, motion and verify packages. The latter two came from [Blood v0.0.28](https://github.com/anomalyco/blood/tree/c3b7430d145ebedb7248e0b92a86780d14c8c211/pkg) as local dependencies. Toolchain and linker changes may change the output. Update the pinned size test when replacing the fixture.

- Raw module size is 78,991 bytes.
- SHA-256 is `5170d0c863ee78481b311eb4051661d6ab963d3ffa000749de1e44918990c4f6`.
- The tested browser was Chrome 159. A matching root adopted 7 nodes and created 0. Empty markup produced 7 new nodes. A wrong tag produced a remount. The sampled increment emitted one 32-byte patch with one operation.

These measurements describe this example only. Inspect the source of the [runtime](https://github.com/anomalyco/blood-web/blob/924c0d09f50ba3603a264d2f0c241122f460b25c/js/blood-core.js) and [network events](https://github.com/anomalyco/blood-web/blob/924c0d09f50ba3603a264d2f0c241122f460b25c/js/blood-net.js) when updating the integration.
