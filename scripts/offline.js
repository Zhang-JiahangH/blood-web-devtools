// These counters need no dynamic chunks. Keep their original boot runtime.
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
const home = 'https://zhang-jiahangh.github.io/blood-web-devtools/';
const embed = async path => (await readFile(path,'utf8')).replace(/<\/script/gi,'<\\/script');
const license = '\n<!--\n' + await readFile('LICENSE','utf8') + '\n' +
  await readFile('demo/vendor/LICENSE','utf8') + '\n-->\n';
const tools = await embed('dist/blood-web-devtools.js');
const boot = await embed('demo/vendor/blood-boot.min.js');
const labCss = await embed('demo/style.css');
let lab = (await readFile('hydration.html','utf8'))
  .replace('href="./"', 'href="' + home + '"')
  .replace('<link rel="stylesheet" href="./demo/style.css">', () => '<style>' + labCss + '</style>')
  .replace('<script src="./dist/blood-web-devtools.js"></script>', () => '<script>' + tools + '</script>')
  .replace('<script type="module" src="./demo/vendor/blood-boot.min.js"></script>', () => '<script type="module">' + boot + '</script>');
// Local data URLs have no Content-Length. Use the buffer fallback for byte counts.
for (const id of ['counter','slots-counter']) {
  const name = 'demo/vendor/' + id + '.wasm';
  const data = await readFile(name, 'base64');
  lab = lab.replace('./' + name,'data:application/octet-stream;base64,' + data);
}
const code = await embed('dist/inspector.js');
const integrity = createHash('sha256').update(code).digest('base64');
const css = await embed('inspector/style.css');
const inspector = (await readFile('index.html','utf8'))
  .replace(`script-src 'self'`,`script-src 'sha256-${integrity}'`)
  .replace('href="./"', 'href="#"')
  .replace('href="./hydration.html"', 'href="' + home + 'hydration.html"')
  .replace('<link rel="stylesheet" href="./inspector/style.css">', () => '<style>' + css + '</style>')
  .replace('<script src="./dist/inspector.js" defer></script>', '')
  .replace('</body>', () => '<script>' + code + '</script></body>');
await mkdir('test-results', {recursive:true});
await writeFile(process.argv[2] || 'test-results/offline.html', lab + license);
await writeFile('test-results/blood-wasm-inspector.html', inspector + license);
