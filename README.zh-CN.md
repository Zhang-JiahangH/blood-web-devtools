# Blood Web Devtools

[English](README.md) · [示例源码](index.html) · [重新编译计数器](docs/fixture.md)

用来排查三个常见问题。哪些 Blood 组件没启动？页面为什么重建了服务端 HTML？哪份 Wasm 超过了体积上限？

![Blood 计数器与调试面板](docs/demo.png)

独立开源项目，针对 [blood-web v4](https://github.com/anomalyco/blood-web/tree/924c0d09f50ba3603a264d2f0c241122f460b25c)。示例由 [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) 编译。检查现成的产物不需要安装编译器。

## 发布前检查

在 Node.js 20.19 及以上版本中直接从 GitHub 安装。

```sh
npm install -D https://github.com/Zhang-JiahangH/blood-web-devtools/archive/refs/tags/v0.1.0.tar.gz
npx blood-web-devtools --site ./dist --max-gzip 40000
```

`--site` 指向站点根目录。工具会解析 HTML，检查组件属性、Wasm 路径、标准命名的运行时脚本和声明的延迟加载文件，出错时给出文件名和行号。同一个 Wasm 只检查一次。上面的命令把每个模块的 gzip 上限定为 40,000 字节。

| 用途 | 命令 |
| --- | --- |
| 检查单个组件、导入导出和原始大小 | `npx blood-web-devtools counter.wasm --max-bytes 100000` |
| 输出 JSON | `npx blood-web-devtools --site ./dist --json` |
| 检查导出的记录里是否有重新挂载、失败请求或尚未就绪的立即启动组件 | `npx blood-web-devtools --trace blood-web-trace.json` |

返回码 0 表示通过，1 表示检查失败，2 表示参数或站点、报告输入有误。外部资源只提示，工具不会联网抓取。纯静态站点没有组件时会返回失败。动态创建的组件和自定义路由请用浏览器面板检查。

## 在开发环境里定位问题

把 [独立脚本](dist/blood-web-devtools.js) 放到开发服务器的静态目录，在现有启动脚本之前加载。

```html
<script src="/blood-web-devtools.js"></script>
<script type="module" src="/blood-boot.min.js"></script>
```

- **Locate** 高亮对应组件。看到 `Waiting` 时先看启动策略，`manual` 和 `visible` 可能在等触发条件。
- **adopt** 表示复用已有 HTML，**mount** 表示从空容器开始，**remount** 表示复用失败后重建。遇到重建时，先核对初始数据、元素顺序及空白文本节点。
- **Export** 会保存最近 200 条事件和累计数据。自动化测试可读取 `window.BloodWebDevtools.snapshot()`。为了检查初始挂载，请在启动前加载脚本并保留首屏记录。
- **Patch ops** 按页面累计。当前框架没在更新事件里提供组件 ID。**Last Wasm** 是运行时最近报告的长度，可能经过压缩。精确文件大小以 CLI 为准。

生产版和 slots-pure 版会移除事件跟踪。检查器只验证约定的导出名称和种类、零宿主导入等结构条件，无法保证函数签名和执行结果。它适用于 blood-web 交互组件，普通计算模块有自己的接口。

## 本地体验

克隆仓库后执行 `npm run demo`，打开 [本地示例](http://127.0.0.1:4173/)。点击加减按钮，观察 Wasm 输出的更新指令。用 `npm run offline` 生成可双击打开的 `test-results/offline.html`。开发和测试命令见 [英文说明](README.md)。

面板仅用于开发环境。它启用框架的跟踪开关，页面上的其他监听器仍可能看到原始事件。导出的 JSON 省略 URL、响应正文、SSE 数据、初始参数和编译日志，保留组件名。分享前请核对组件名。工具不发送遥测数据。

代码按 [MIT 协议](LICENSE) 发布。示例运行时和计数器的版权归 [Anomaly](demo/vendor/LICENSE) 所有。
