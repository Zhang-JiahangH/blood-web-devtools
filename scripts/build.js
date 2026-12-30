import {build} from 'esbuild';

const defaults = {
  bundle:true, format:'iife', platform:'browser', target:'es2020',
  minify:true, legalComments:'inline', charset:'utf8',
};
const worker = await build({...defaults, entryPoints:['inspector/worker.js'], write:false});
await Promise.all([
  build({...defaults, entryPoints:['inspector/main.js'], loader:{'.wasm':'base64'},
    define:{WORKER_CODE:JSON.stringify(worker.outputFiles[0].text)}, outfile:'dist/inspector.js'}),
  build({...defaults, entryPoints:['src/browser.js'], loader:{'.css':'text'}, outfile:'dist/blood-web-devtools.js'}),
]);
