const copy = {
  duration:['EXAMPLE  /  Blood 0.0.28 · i32 and i64','示例  /  Blood 0.0.28 的 i32 和 i64'],
  showCounters:['Compare two counters →','比较两种计数器 →'],
  showDuration:['Try a breaking change →','试试不兼容的改动 →'],
  lesson64:['Same export name, different JS call. A accepts duration_ms(10, 35). In B, passing numbers throws a TypeError. Use duration_ms(10n, 35n) to get 25n.','导出名相同，JS 调用方式变了。A 接受 duration_ms(10, 35)。B 传入普通数字会触发 TypeError，改用 duration_ms(10n, 35n) 才会得到 25n。'],
  lesson32:['Switching back to i32 changes both parameters and the return value. B accepts duration_ms(10, 35) and returns the number 25.','切回 i32 后，两个参数和返回值都变了。B 接受 duration_ms(10, 35)，返回普通数字 25。'],
  sample:['Example','示例'],changedOne:['interface change','处接口变更'],
  lab: ['Hydration lab','组件实验室'], title: ['Wasm inspector','Wasm 检查器'],
  intro: ['Compare two builds or inspect one .wasm file. Files stay in your browser.','比较两个构建版本，也可以单独检查一个 .wasm 文件。全程在浏览器本地处理。'],
  load:['Load example','载入示例'],pick:['Open Wasm','打开 Wasm'],clear:['Clear files','清空文件'],
  base:['Baseline','基准文件'],current:['Candidate','待检查文件'],raw:['Raw','原始大小'],
  drop:['Drop one or two .wasm files here','将一到两个 .wasm 文件拖到这里'],
  order:['For a pair, select the baseline first. Up to 32 MiB each.','选择两个文件时，请先选基准文件。每份文件上限 32 MiB。'],
  contract:['Host interface','宿主接口'],symbols:['Interface','接口'],changes:['Changes','变更'],
  sections:['Sections','二进制分段'],export:['Export JSON ↓','导出 JSON ↓'],copy:['Copy','复制'],
  how:['How to read these checks','检查范围与限制'],docs:['CLI and CI guide ↗','命令行和 CI 指南 ↗'],
  foot:['Independent project · MIT · No analytics','独立开源项目 · MIT · 无跟踪统计'],
  offline:['Download offline inspector ↓','下载离线检查器 ↓'],swap:['Swap baseline and candidate','交换基准和待检查文件'],
  labelA:['Remove baseline','移除基准文件'],labelB:['Remove candidate','移除待检查文件'],
  filter:['Filter symbols','按名称或类型筛选'],demo:['EXAMPLE  /  Blood 0.0.28 · two counters','示例  /  Blood 0.0.28 的两种计数器'],
  waiting:['Reading locally…','正在本地读取…'],user:['LOCAL  /  Up to 32 MiB per file','本机文件  /  每份上限 32 MiB'],
  addBase:['Compare with a file','添加比较基准'], addCurrent:['Choose a .wasm file','选择 .wasm 文件'],
  only:['File size','文件大小'],delta:['Size change · B vs A','体积变化 · B 相对 A'],est:['gzip estimate','gzip 估算'],
  pass:['Matches blood-web v4 checks','符合 blood-web v4 检查条件'],
  generic:['General Wasm module','通用 Wasm 模块'],
  fail:['Check blood-web v4 requirements','未通过 blood-web v4 检查'],
  same:['No interface changes detected','未发现接口变更'],changed:['interface changes','处接口变更'],
  breaking:['potentially breaking','处可能影响兼容性'],unknown:['Incomplete signature comparison','部分类型无法比较'],
  imports:['imports','项导入'],exports:['exports','项导出'],oneImport:['import','项导入'],oneExport:['export','项导出'],
  iconImport:['Import','导入'],iconExport:['Export','导出'],nothing:['No matching symbols','没有匹配的接口'],
  single:['Add another module to compare the interface.','再添加一份模块即可比较接口。'],
  noDiff:['No changes in the inspected interface. See Sections for the byte breakdown.','可识别的接口没有变化。切换到“二进制分段”查看体积变化。'],
  partial:['Only the names and kinds of some symbols could be inspected.','部分符号只能检查名称和类别。'],
  name:['Symbol','名称'],kind:['Kind','类型'],signature:['Signature or limits','函数签名或限制'],direction:['Direction','方向'],
  changesTitle:['Change','变化'],section:['Section','分段'],bytes:['bytes','字节'],total:['Total','合计'],
  before:['Before','旧接口'],after:['After','新接口'],difference:['Difference','差值'],
  added:['Added','新增'],removed:['Removed','移除'],change:['Changed','修改'],warning:['Review','需检查'],
  more:['Show more','显示更多'],copied:['Copied','已复制'],manual:['Select and copy','请手动复制'],
  limit:['Use one or two files up to 32 MiB each.','请选择一到两个文件，单个文件最大 32 MiB。'],
  many:['Too many symbols to render. Use the CLI for this module.','接口数量过多，请使用命令行检查。'],
  invalid:['The file is not a valid core Wasm module for this browser.','此文件无法被当前浏览器识别为有效的核心 Wasm 模块。'],
  read:['Could not read this file. Try another local file.','无法读取该文件，请重新选择。'],
  worker:['This browser could not start the local worker. Try a recent browser or the CLI.','当前浏览器无法启动本地 Worker，请使用新版浏览器或命令行。'],
  timeout:['Local inspection exceeded 30 seconds. Try a smaller file.','本地检查超过 30 秒，请尝试较小的文件。'],
  typed:['TypeScript describes raw Wasm values. Check the source for signedness, memory ownership and pointer/length pairs.','声明仅反映 Wasm 的底层类型。符号位、内存归属及指针和长度的对应关系请核对源码。'],
  typeFail:['Cannot generate reliable declarations for these boundary types.','无法为这些边界类型生成可靠的声明。'],
  sNote:['Sizes include each section’s header. The first 8 bytes hold the module header.','分段长度包含各自的头信息。文件前 8 字节为模块头。'],
  fnNote:['i64 crosses the JavaScript boundary as bigint. A memory page is 64 KiB. * means no declared maximum.','i64 在 JS 中对应 bigint。一个内存页为 64 KiB。* 表示未声明上限。'],
  dNote:['New host imports, removed exports and changed signatures require review. Matching names and types do not guarantee identical behavior.','新增导入、移除导出或签名变化需要复核。名称和类型相同仍可能有行为差异。'],
  help1:['Drop two files in baseline → candidate order. For one file, use Open Wasm. Choose A or B to inspect its symbols. Files are validated and compiled in a local worker. The inspector never instantiates them or calls their exports.','选择两份文件时先选基准，再选新版本。点击“打开 Wasm”也能检查单个文件。可用 A、B 切换接口。检查器只在本地 Worker 内验证和编译模块，不创建实例或调用模块函数。'],
  help2:['The blood-web check looks for unshared 32-bit memory, zero imports and the v4 signatures of bw_call, blood_alloc and blood_free. Standalone Wasm can legitimately use other contracts.','blood-web 检查要求非共享的 32 位内存、零宿主导入和规定的 bw_call、blood_alloc、blood_free 函数签名。独立 Wasm 模块可以使用其他接口。'],
  help3:['Changes compare external names, kinds, core signatures, global types and table or memory limits. Recursive types, initial values and behavior are outside this check. Browser gzip is an estimate. The CLI uses gzip level 9.','比较范围包括外部名称、类别、核心函数签名、全局变量类型、表和内存限制。未覆盖递归类型、初始值和执行行为。浏览器显示 gzip 估算值，CLI 使用级别 9。'],
  help4:['The demo compares the upstream counter and slots-counter built with Blood 0.0.28. They share an entry signature and implement different UI paths. Check the hydration lab to run either example.','示例使用 Blood 0.0.28 编译的官方 counter 和 slots-counter。两种 UI 实现具有相同的入口签名。可在组件实验室中直接运行。'],
};

let lang = 0;
export const t = key => copy[key]?.[lang] ?? key;
export function setLanguage(chinese) {
  lang = chinese ? 1 : 0;
  document.documentElement.lang = chinese ? 'zh-CN' : 'en';
  document.title = t('title') + ' · Blood Web Devtools';
  for (const n of document.querySelectorAll('[data-t]')) n.textContent = t(n.dataset.t);
  document.querySelector('#lang').textContent = chinese ? 'English' : '中文';
  document.querySelector('#lang').lang = chinese ? 'en' : 'zh-CN';
  for (const [id,label] of [['swap','swap'],['removeBase','labelA'],['removeCurrent','labelB'],['search','filter']]) {
    const n = document.getElementById(id);
    n.title = t(label);
    n.setAttribute('aria-label', t(label));
  }
  document.getElementById('search').placeholder = t('filter');
  document.getElementById('help').replaceChildren(...['help1','help2','help3','help4'].map(key => {
    const p = document.createElement('p');
    p.textContent = t(key);
    return p;
  }));
}
