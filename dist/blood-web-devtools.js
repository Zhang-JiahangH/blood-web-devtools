(()=>{var u=e=>Number.isFinite(e)&&e>=0?Math.min(Math.round(e),Number.MAX_SAFE_INTEGER):0,x=(e,n,r)=>n.includes(e)?e:r,F="click dblclick pointerdown pointerup pointermove pointerover pointerout pointercancel lostpointercapture toggle scroll contextmenu focusin focusout change input submit keydown keyup close".split(" "),U="adopt mount remount route layout frame visible online hmr-swap exit-unmount".split(" "),q="connected wasm css server ssr-sync contract-swap error rollback".split(" ");function W(e){return typeof e=="string"&&/^[\w.-]{1,72}$/.test(e)?e:"(unnamed)"}function H(e){if(typeof e!="string")return"patch";let[n,r]=e.split(":");return n==="event"?x(r,F,"event"):x(n,[...U,"fetch","sse","timer","shortcut","host"],"patch")}function J(e){if(!e||typeof e!="object")return null;switch(e.kind){case"bwop":return{kind:"patch",reason:H(e.reason),ops:u(e.ops),bytes:u(e.bytes),created:u(e.created),adopted:u(e.adopted)};case"hydrated":return{kind:"hydrated",part:W(e.part),wasmBytes:u(e.wasmBytes),adopted:u(e.adopted),created:u(e.created)};case"http":case"c.fetch":case"timeout":case"error":return typeof e.method!="string"||typeof e.status!="number"?null:{kind:"http",result:x(e.kind,["timeout","error"],"response"),method:x(e.method.toUpperCase(),["GET","HEAD","POST","PUT","DELETE","PATCH","OPTIONS"],"HTTP"),status:u(e.status),bytes:u(e.bytes),ms:u(e.ms)};case"sse":return{kind:"sse",event:x(e.name,["open","message","error","close"],"message")};case"hmr":return{kind:"hmr",event:x(e.event,q,"update"),buildMs:u(e.buildMs),swapMs:u(e.swapMs),status:u(e.status),patchBytes:u(e.patchBytes)};default:return null}}var O=()=>({events:0,patches:0,ops:0,patchBytes:0,remounts:0,hydrated:0,adopted:0,created:0,lastWasmBytes:0,httpErrors:0});function I(e=200,n=()=>performance.now()){if(!Number.isInteger(e)||e<1||e>5e3)throw new RangeError("Invalid capacity");let r=n(),s=!1,o=O(),c=[];return{record(t){if(s)return!1;let i=J(t);return i?(i.msSinceStart=u(n()-r),o.events++,i.kind==="patch"?(o.patches++,o.ops+=i.ops,o.patchBytes+=i.bytes,i.reason==="remount"&&o.remounts++):i.kind==="hydrated"?(o.hydrated++,o.adopted+=i.adopted,o.created+=i.created,o.lastWasmBytes=i.wasmBytes):i.kind==="http"&&(!i.status||i.status>=400)&&o.httpErrors++,c.length===e&&c.shift(),c.push(i),!0):!1},pause(t=!0){s=!!t},clear(){c.length=0,o=O(),r=n()},snapshot(){return{version:1,paused:s,totals:{...o},dropped:o.events-c.length,events:c.map(t=>({...t}))}}}}function P(e){let n=t=>e.getAttribute("data-bw-"+t),r=x((n("boot")||"").toLowerCase(),["visible","interact","idle","manual"],"eager"),s=n("hydrated")==="1",o=n("props")||"",c=[];return n("src")?.trim()||c.push("Missing data-bw-src"),n("island")?.trim()||c.push("Empty data-bw-island"),(o.length%2||/[^0-9a-f]/i.test(o))&&c.push("Invalid hex in data-bw-props"),{name:W(n("island")),mode:r,ready:s,issues:c}}var A=`:host {
  all: initial;
  display:block; position:fixed; z-index:2147483500; right:14px; bottom:14px;
  width:min(514px, calc(100vw - 28px)); color:#f4f4ef; color-scheme:dark;
  font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  --mono:ui-monospace,"SF Mono",Consolas,monospace;
  --line:#38393f; --muted:#b4b5c0; --green:#94e3b0; --orange:#ff907b;
}
:host([inline]){position:static; width:100%}
[hidden] {display:none!important}
* {box-sizing:border-box}
section,.launcher {border:1px solid #414249; border-radius:15px; background:#191a1f; box-shadow:0 15px 50px #06071a29}
section {max-height:calc(100dvh - 30px); overflow:auto; scrollbar-width:thin}
:host([inline]) section {max-height:none}
button {cursor:pointer; appearance:none; font:inherit; color:#d4d5dc; border:1px solid transparent; border-radius:6px; padding:5px 9px; background:transparent; font-size:12px}
button:hover,button[aria-pressed=true]{background:#35373f;color:white}
button:focus-visible,#log:focus-visible {outline:2px solid #89caff; outline-offset:-2px}
.launcher {display:block;margin-left:auto;padding:10px 18px;color:white}
header,.island-head,nav,footer {display:flex;align-items:center;gap:3px;padding:13px 18px}
header {border-bottom:1px solid var(--line)}
strong {font-weight:600;margin-right:auto;letter-spacing:-.25px}
i {display:inline-block;border-radius:50%;background:var(--green);width:7px;height:7px;margin:0 10px 2px 1px;box-shadow:0 0 0 4px #94e3b012}
i.paused {background:var(--orange)}
#close {font-size:18px;padding:0 7px}
.metrics {display:grid;grid-template-columns:1.2fr .95fr 1fr 1.1fr;padding:20px 19px 17px;background:linear-gradient(115deg,#25262c,#1c1d23)}
small {display:block;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;font:500 10.5px/1.6 var(--mono)}
b {display:block;margin-top:6px; font:500 18px/1.2 var(--mono);letter-spacing:-.75px}
.island-head {padding:15px 19px 8px;justify-content:space-between}
#count,.mode,.locate,footer {color:var(--muted); font:11px/1.5 var(--mono)}
#islands {max-height:132px;overflow:auto;padding:0 13px}
.island {width:100%;display:grid;grid-template-columns:minmax(60px,1fr) .68fr .7fr auto;align-items:center;gap:5px;text-align:left;background:#24252b;padding:10px;margin:0 0 3px; font:12px/1.5 var(--mono)}
.name {white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f3f2f7}
.locate {color:#dddce1}
#hint {font:12px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;color:#ffd4a2;padding:10px 13px;margin:10px 14px 0;background:#382b22;border-radius:7px;overflow-wrap:anywhere}
nav {border-bottom:1px solid var(--line);padding:16px 14px 10px 19px}
nav small {margin-right:auto}
#log {height:178px;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}
.trace {display:grid;grid-template-columns:63px 64px 1fr auto;align-items:center;gap:5px;padding:10px 18px;border-bottom:1px solid #ffffff0e;font:11.5px/1.5 var(--mono)}
.trace:first-child {background:#ffffff04}
time {color:#a2a3af;font-size:11px}
.detail {text-align:right;color:#c9cad4}
.warn {color:#ffb27c}
.patch {color:#ff9881}
.hydrated,.ok {color:var(--green)}
.http,.sse {color:#99cbff}
.hmr {color:#d7a9ff}
.empty {color:var(--muted);text-align:center;padding:45px 5px}
footer {justify-content:space-between;gap:12px;border-top:1px solid var(--line);font-size:10px;padding-block:11px}
.marker {pointer-events:none;position:fixed;outline:3px solid #ff5e42;background:#ff654320;outline-offset:4px;border-radius:4px;z-index:2147483600}
@media(max-width:560px){
  header,nav,footer,.metrics,.island-head {padding-inline:11px}
  strong {font-size:12px}
  button {padding:4px;font-size:11px}
  #close {padding:0 3px}
  i {margin-right:6px}
  b {font-size:14px}
  small {font-size:9px}
  .trace {font-size:10px;grid-template-columns:46px 47px 1fr auto;padding-inline:10px}
  time {font-size:9px}
  #islands {padding-inline:9px}
  footer {font-size:9px}
}
@media(max-width:380px){.trace{grid-template-columns:46px 1fr auto} time{display:none}}
`;var T=e=>e<1024?e+" B":e<1048576?(e/1024).toFixed(1)+" KiB":(e/1048576).toFixed(2)+" MiB",L=(e,n)=>e+" "+n+(e===1?"":"s");function m(e,n,r){let s=document.createElement(e);return s.className=n,r!==void 0&&(s.textContent=r),s}function $(e){switch(e.kind){case"hydrated":return["Ready",e.part,e.adopted+" reused \xB7 "+e.created+" new"];case"patch":return["DOM",e.reason,L(e.ops,"op")+" \xB7 "+T(e.bytes)];case"http":return[e.method,e.status||e.result,e.ms+" ms \xB7 "+T(e.bytes)];case"sse":return["SSE",e.event,"stream"];case"hmr":return["HMR",e.event,e.buildMs+" ms build \xB7 "+e.swapMs+" ms swap"]}}function K(e){let n=document.createElement("a");n.href=URL.createObjectURL(new Blob([JSON.stringify(e,null,2)],{type:"application/json"})),n.download="blood-web-trace.json",n.click(),setTimeout(()=>URL.revokeObjectURL(n.href),1e3)}function V(e){let{islands:n,totals:r}=e,s=n.find(o=>o.issues.length);return s?s.name+" \xB7 "+s.issues.join(" \xB7 ")+". Check the island markup and asset path.":r.remounts?L(r.remounts,"remount")+". Compare server HTML with the initial view. Check node order, whitespace and props.":r.httpErrors?L(r.httpErrors,"failed request")+". Inspect the Network tab for the response.":n.length?n.some(o=>!o.ready&&o.mode==="eager")?"Waiting for eager boot. If it stalls, check the Wasm request and browser console.":!r.events&&n.some(o=>o.ready)?"No trace yet. Load this script before the trace-enabled blood-boot.min.js and interact with an island.":"":"No islands found. Looking for [data-bw-island] in this document."}var D={All:()=>!0,DOM:e=>e.kind==="patch"||e.kind==="hydrated",Network:e=>e.kind==="http"||e.kind==="sse",HMR:e=>e.kind==="hmr"};function _(e,n,r){let s=document.createElement("blood-web-devtools");n&&s.setAttribute("inline","");let o=s.attachShadow({mode:"open"}),c=m("style","",A);r&&(c.nonce=r),o.innerHTML=`
    <button class="launcher" hidden>Blood \xB7 Devtools</button>
    <section aria-label="Blood Web Devtools">
      <header>
        <strong><i></i>Blood Web Devtools</strong>
        <button id="pause">Pause</button><button id="clear">Clear</button>
        <button id="save" title="Download trace as JSON">Export</button>
        <button id="close" title="Minimize" aria-label="Minimize">\u2212</button>
      </header>
      <div class="metrics">
        <div><small>Last Wasm</small><b id="size" title="Reported bytes at last hydration, not total transfers">\u2014</b></div>
        <div><small>Reused</small><b id="reuse">0</b></div>
        <div><small>Patch ops</small><b id="ops">0</b></div>
        <div><small>Patch data</small><b id="bytes">0 B</b></div>
      </div>
      <div class="island-head"><small>Islands</small><span id="count"></span></div>
      <div id="islands"></div>
      <div id="hint" role="status" hidden></div>
      <nav aria-label="Trace filter"><small>Page trace</small></nav>
      <div id="log" tabindex="0" aria-label="Recent events"></div>
      <footer><span id="state"></span><span id="retained"></span></footer>
    </section><div class="marker" hidden></div>`,o.prepend(c),(n||document.body).append(s);let t=l=>o.querySelector(l),i="All",y,g=t(".marker");function f(l){l.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});let d=l.getBoundingClientRect();clearTimeout(y),Object.assign(g.style,{top:d.top+"px",left:d.left+"px",width:d.width+"px",height:d.height+"px"}),g.hidden=!1,y=setTimeout(()=>{g.hidden=!0},1300)}for(let l of Object.keys(D)){let d=m("button","",l);d.onclick=()=>{i=l,t("#log").scrollTop=0,e.open()},t("nav").append(d)}t("#save").onclick=()=>K(e.snapshot()),t("#pause").onclick=()=>e.pause(!e.snapshot().paused),t("#clear").onclick=e.clear,t("#close").onclick=e.close,t(".launcher").onclick=e.open;let k=[],w="";return{visible:()=>!t("section").hidden,toggle(l){t("section").hidden=!l,t(".launcher").hidden=l},destroy(){clearTimeout(y),s.remove()},render(l,d){let{events:h,totals:p,islands:b,paused:S}=l;t("i").classList.toggle("paused",S),t("#pause").textContent=S?"Resume":"Pause",t("#size").textContent=p.lastWasmBytes?T(p.lastWasmBytes):"\u2014",t("#reuse").textContent=p.adopted,t("#ops").textContent=p.ops,t("#bytes").textContent=T(p.patchBytes),t("#count").textContent=b.filter(a=>a.ready).length+" / "+b.length+" ready";let B=JSON.stringify(b);(w!==B||d.some((a,E)=>a!==k[E]))&&(t("#islands").replaceChildren(...b.map((a,E)=>{let v=m("button","island");v.title="Locate "+a.name;let C=a.issues.length?"Check":a.ready?"Ready":"Waiting";return v.append(m("span","name",a.name),m("span","mode",a.mode),m("span",C==="Ready"?"ok":"warn",C),m("span","locate","Locate \u2197")),v.onclick=()=>f(d[E]),v})),k=d,w=B);let M=V(l);t("#hint").hidden=!M,t("#hint").textContent=M;for(let a of o.querySelectorAll("nav button"))a.setAttribute("aria-pressed",String(i===a.textContent));let R=h.filter(D[i]).reverse(),z=R.map(a=>{let[E,v,C]=$(a),N=m("div","trace"),j=a.reason==="remount"||a.event==="error"||a.event==="rollback"||a.kind==="http"&&(!a.status||a.status>=400);return N.append(m("time","",(a.msSinceStart/1e3).toFixed(3)+"s"),m("span",j?"warn":a.kind,E),m("span","name",v),m("span","detail",C)),N});t("#log").replaceChildren(...z.length?z:[m("p","empty","No events in this view")]),t("#state").textContent=S?"Recording paused":"Recording \xB7 page-wide",t("#retained").textContent=R.length+" of "+L(p.events,"event")+(l.dropped?" \xB7 "+l.dropped+" evicted":"")}}}/*! Blood Web Devtools · MIT · github.com/Zhang-JiahangH/blood-web-devtools */function X(){let e=I(),n=document.currentScript,r=window.__bwTrace,s,o,c,t,i=()=>[...document.querySelectorAll("[data-bw-island]")];function y(d){let h=P(d),p=d.getAttribute("data-bw-src");if(!p)return h;try{let b=new URL(p,document.baseURI);b.hash="";let B=performance.getEntriesByName(b.href,"resource").at(-1)?.responseStatus;!h.ready&&B>=400&&h.issues.push(`Wasm returned HTTP ${B}`)}catch{h.issues.push("Check the Wasm URL")}return h}function g(){return{...e.snapshot(),islands:i().map(y)}}function f(){!s||o||(o=requestAnimationFrame(()=>{o=0,s.visible()&&s.render(g(),i())}))}function k(d){e.record(d.detail)&&f()}let w={snapshot:g,pause(d=!0){e.pause(d),f()},clear(){e.clear(),f()},open(){s?.toggle(!0),f()},close(){s?.toggle(!1)},destroy(){window.BloodWebDevtools===w&&(window.removeEventListener("bw:trace",k),window.removeEventListener("load",f),document.removeEventListener("DOMContentLoaded",l),c?.disconnect(),t?.disconnect(),cancelAnimationFrame(o),s?.destroy(),window.__bwTrace===!0&&(r===void 0?delete window.__bwTrace:window.__bwTrace=r),delete window.BloodWebDevtools)}};function l(){let d=document.querySelector("[data-bw-devtools-panel]");s=_(w,d,n?.nonce),c=new MutationObserver(h=>{h.some(p=>p.type==="attributes"||[...p.addedNodes,...p.removedNodes].some(b=>b.nodeType===1&&(b.matches("[data-bw-island]")||b.querySelector("[data-bw-island]"))))&&f()}),c.observe(document.documentElement,{subtree:!0,childList:!0,attributes:!0,attributeFilter:["data-bw-island","data-bw-boot","data-bw-src","data-bw-props","data-bw-hydrated"]}),window.PerformanceObserver?.supportedEntryTypes?.includes("resource")&&(t=new PerformanceObserver(h=>{h.getEntries().some(p=>p.responseStatus>=400)&&f()}),t.observe({type:"resource"})),f()}window.__bwTrace=!0,window.BloodWebDevtools=w,window.addEventListener("bw:trace",k),window.addEventListener("load",f),document.readyState==="loading"?document.addEventListener("DOMContentLoaded",l,{once:!0}):l()}typeof window<"u"&&!window.BloodWebDevtools&&X();})();
