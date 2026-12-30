// This counter uses no motion, host or network effects. Its boot chunk
// never needs a dynamic import. Keep the embedded runtime unmodified.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
const embed = async path => (await readFile(path, 'utf8')).replace(/<\/script/gi, '<\\/script');
const wasm = await readFile('demo/vendor/counter.wasm', 'base64');
const tools = await embed('dist/blood-web-devtools.js');
const boot = await embed('demo/vendor/blood-boot.min.js');
const html = (await readFile('index.html', 'utf8'))
  .replace('<link rel="stylesheet" href="./demo/style.css">', '<style>' + await embed('demo/style.css') + '</style>')
  .replace('<script src="./dist/blood-web-devtools.js"></script>', () => '<script>' + tools + '</script>')
  .replace('data-bw-src="./demo/vendor/counter.wasm"', 'data-bw-src="data:application/wasm;base64,' + wasm + '"')
  .replace('<script type="module" src="./demo/vendor/blood-boot.min.js"></script>', () => '<script type="module">' + boot + '</script>');
await mkdir('test-results', {recursive:true});
await writeFile(process.argv[2] || 'test-results/offline.html', html + '\n<!--\n' +
  (await readFile('LICENSE', 'utf8')) + '\n' + (await readFile('demo/vendor/LICENSE', 'utf8')) + '\n-->\n');
