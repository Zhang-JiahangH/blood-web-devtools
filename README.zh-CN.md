# Blood Web Devtools

[在线检查器](https://zhang-jiahangh.github.io/blood-web-devtools/?lang=zh) · [运行计数器](https://zhang-jiahangh.github.io/blood-web-devtools/hydration.html) · [离线下载](https://github.com/Zhang-JiahangH/blood-web-devtools/releases/latest) · [English](README.md)

**升级 Wasm 后，原来的 JS 还能照常调用吗？** 拖入两份构建产物，检查新增导入、移除导出、签名变化和各分段体积。也能为单个文件生成 TypeScript 声明，或给 blood-web 页面加上调试面板，定位 HTML 被重建的原因。

![两个 Blood 计数器的接口与体积差异](docs/inspector.png)

独立开源项目，针对 [blood-web v4](https://github.com/anomalyco/blood-web/tree/924c0d09f50ba3603a264d2f0c241122f460b25c)。示例由 [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) 编译。检查现成的产物不需要安装编译器。

## 一分钟体验

[试试不兼容的改动](https://zhang-jiahangh.github.io/blood-web-devtools/?example=bigint&lang=zh)。这两个 Blood 模块的大小只差 6 字节，都导出 `duration_ms`。新版把参数和返回值从 `i32` 改成 `i64`。原先的 `duration_ms(10, 35)` 会报错，改用 `duration_ms(10n, 35n)` 即可。附 [源码和复现步骤](docs/interop.md#same-export-different-js-call)。

1. 打开检查器。内置的两个官方计数器有相同的六项导出。查看“二进制分段”，Code 部分从 76,766 字节降到 18,577 字节。这两个示例采用不同的 UI 实现，不能由此推断其他项目的性能。
2. 打开 TypeScript 视图。`bw_call` 的第二个参数是 `i64`，JS 需要传 `0n` 这样的 `bigint`。支持复制或下载声明。
3. “打开 Wasm”允许一次选择一到两份文件，第一份用作基准，也能单独替换 A 或 B。在“变更”中查看哪些宿主调用需要修改。

文件在本地 Worker 内编译，不创建模块实例，不调用模块函数。每份文件最大 32 MiB，另有限时和元数据量限制。浏览器中的 gzip 为估算值，命令行使用级别 9。报告省略文件名和原始数据，保留符号和分段名，分享前请核对。下载 [单文件 HTML](https://github.com/Zhang-JiahangH/blood-web-devtools/releases/latest/download/blood-wasm-inspector.html) 可直接断网运行。

## 发布前检查

在 Node.js 20.19 及以上版本中直接从 GitHub 安装。

```sh
npm install -D https://github.com/Zhang-JiahangH/blood-web-devtools/releases/download/v0.2.1/blood-web-devtools-0.2.1.tgz
npx blood-web-devtools --site ./dist --max-gzip 40000
```

`--site` 指向站点根目录。工具会解析 HTML，检查组件属性、Wasm 路径、标准命名的运行时脚本和声明的延迟加载文件，出错时给出文件名和行号。同一个 Wasm 只检查一次。上面的命令把每个模块的 gzip 上限定为 40,000 字节。

| 用途 | 命令 |
| --- | --- |
| 检查单个组件、导入导出和原始大小 | `npx blood-web-devtools counter.wasm --max-bytes 100000` |
| 检查普通 Wasm 模块 | `npx blood-web-devtools --module sheet.wasm --json` |
| 检查组件的接口变更，限制原始体积增长 1 KiB | `npx blood-web-devtools --compare old.wasm new.wasm --max-increase 1024` |
| 比较两个独立模块 | `npx blood-web-devtools --module --compare a.wasm b.wasm` |
| 生成 JS 互调用的类型声明 | `npx blood-web-devtools --types sheet.wasm > sheet.d.ts` |
| 输出 JSON | `npx blood-web-devtools --site ./dist --json` |
| 检查导出的记录里是否有重新挂载、失败请求或尚未就绪的立即启动组件 | `npx blood-web-devtools --trace blood-web-trace.json` |

返回码 0 表示通过，1 表示检查失败，2 表示参数或站点、报告输入有误。外部资源只提示，工具不会联网抓取。纯静态站点没有组件时会返回失败。动态创建的组件和自定义路由请用浏览器面板检查。

## 在开发环境里定位问题

![Blood 计数器与调试面板](docs/demo.png)

把 [独立脚本](dist/blood-web-devtools.js) 放到开发服务器的静态目录，在现有启动脚本之前加载。

```html
<script src="/blood-web-devtools.js"></script>
<script type="module" src="/blood-boot.min.js"></script>
```

- **Locate** 高亮对应组件。看到 `Waiting` 时先看启动策略，`manual` 和 `visible` 可能在等触发条件。
- **adopt** 表示复用已有 HTML，**mount** 表示从空容器开始，**remount** 表示复用失败后重建。遇到重建时，先核对初始数据、元素顺序及空白文本节点。
- **Export** 会保存最近 200 条事件和累计数据。自动化测试可读取 `window.BloodWebDevtools.snapshot()`。为了检查初始挂载，请在启动前加载脚本并保留首屏记录。
- **Patch ops** 按页面累计。当前框架没在更新事件里提供组件 ID。**Last Wasm** 是运行时最近报告的长度，可能经过压缩。精确文件大小以 CLI 为准。

生产版和 slots-pure 版会移除事件跟踪。组件检查要求零宿主导入、非共享的 32 位内存，验证 `bw_call`、`blood_alloc`、`blood_free` 和可选的 `__wasm_call_ctors` 签名。普通模块请加 `--module`。

对比模式会拦截新增或修改导入、删除或修改导出、无法完整解码以及超预算的情况。它检查函数与标签签名、表和内存限制、全局变量类型。部分引用类型、递归类型、memory64 等暂未覆盖。名称与签名相同仍可能有行为差异。类型声明只反映底层接口，指针、长度和内存归属要核对源码。参见 [JS 互调示例](docs/interop.md)。

## 本地体验

克隆仓库后执行 `npm run demo`，打开 [检查器](http://127.0.0.1:4173/) 或 [组件实验室](http://127.0.0.1:4173/hydration.html)。点击加减按钮，观察 Wasm 输出的更新指令。用 `npm run offline` 生成可双击打开的 `test-results/offline.html` 和 `test-results/blood-wasm-inspector.html`。参见 [重新编译计数器](docs/fixture.md) 和 [开发测试说明](README.md)。

本地运行 `npm ci` 后，`npm run test:browser` 默认使用 Chrome。另一个可选项是用 `./node_modules/.bin/playwright-core install firefox` 安装测试浏览器，再执行 `BLOOD_BROWSER=firefox npm run test:browser`。两处都改成 `webkit` 即可测试 WebKit。

面板仅用于开发环境。它启用框架的跟踪开关，页面上的其他监听器仍可能看到原始事件。导出的 JSON 省略 URL、响应正文、SSE 数据、初始参数和编译日志，保留组件名。分享前请核对组件名。工具不发送遥测数据。

代码按 [MIT 协议](LICENSE) 发布。示例运行时和计数器的版权归 [Anomaly](demo/vendor/LICENSE) 所有。
