/*! Blood Web Devtools · MIT · github.com/Zhang-JiahangH/blood-web-devtools */
import {createRecorder, describeIsland} from './recorder.js';
import {mountPanel} from './panel.js';

function install() {
  const recorder = createRecorder();
  const script = document.currentScript;
  const previous = window.__bwTrace;
  let panel, frame, observer, resources;
  const roots = () => [...document.querySelectorAll('[data-bw-island]')];

  function islandInfo(root) {
    const info = describeIsland(root);
    const src = root.getAttribute('data-bw-src');
    if (!src) return info;
    try {
      const url = new URL(src, document.baseURI);
      url.hash = '';
      const entries = performance.getEntriesByName(url.href, 'resource');
      const status = entries.at(-1)?.responseStatus;
      if (!info.ready && status >= 400) info.issues.push(`Wasm returned HTTP ${status}`);
    } catch {
      info.issues.push('Check the Wasm URL');
    }
    return info;
  }

  function snapshot() {
    return {...recorder.snapshot(), islands: roots().map(islandInfo)};
  }

  function schedule() {
    if (!panel || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (panel.visible()) panel.render(snapshot(), roots());
    });
  }

  function listen(e) {
    if (recorder.record(e.detail)) schedule();
  }

  const api = {
    snapshot,
    pause(value = true) { recorder.pause(value); schedule(); },
    clear() { recorder.clear(); schedule(); },
    open() { panel?.toggle(true); schedule(); },
    close() { panel?.toggle(false); },
    destroy() {
      if (window.BloodWebDevtools !== api) return;
      window.removeEventListener('bw:trace', listen);
      window.removeEventListener('load', schedule);
      document.removeEventListener('DOMContentLoaded', mount);
      observer?.disconnect();
      resources?.disconnect();
      cancelAnimationFrame(frame);
      panel?.destroy();
      if (window.__bwTrace === true) {
        if (previous === undefined) delete window.__bwTrace;
        else window.__bwTrace = previous;
      }
      delete window.BloodWebDevtools;
    },
  };

  function mount() {
    const slot = document.querySelector('[data-bw-devtools-panel]');
    panel = mountPanel(api, slot, script?.nonce);
    observer = new MutationObserver(records => {
      if (records.some(r => r.type === 'attributes' ||
        [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 &&
          (n.matches('[data-bw-island]') || n.querySelector('[data-bw-island]'))))) schedule();
    });
    observer.observe(document.documentElement, {subtree: true, childList: true, attributes: true,
      attributeFilter: ['data-bw-island','data-bw-boot','data-bw-src','data-bw-props','data-bw-hydrated']});
    if (window.PerformanceObserver?.supportedEntryTypes?.includes('resource')) {
      resources = new PerformanceObserver(records => {
        if (records.getEntries().some(entry => entry.responseStatus >= 400)) schedule();
      });
      resources.observe({type:'resource'});
    }
    schedule();
  }
  window.__bwTrace = true;
  window.BloodWebDevtools = api;
  window.addEventListener('bw:trace', listen);
  window.addEventListener('load', schedule);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
  else mount();
}

if (typeof window !== 'undefined' && !window.BloodWebDevtools) install();
