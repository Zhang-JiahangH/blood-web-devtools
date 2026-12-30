import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const root = new URL('../', import.meta.url);
const files = new Map([
  ['/','text/html; charset=utf-8'],
  ['/index.html','text/html; charset=utf-8'],
  ['/hydration.html','text/html; charset=utf-8'],
  ['/inspector/style.css','text/css'],
  ['/dist/inspector.js','text/javascript'],
  ['/demo/vendor/slots-counter.wasm','application/wasm'],
  ['/demo/style.css','text/css'],
  ['/dist/blood-web-devtools.js','text/javascript'],
  ['/demo/vendor/counter.wasm','application/wasm'],
  ...['boot','net','motion','host'].map(id => ['/demo/vendor/blood-' + id + '.min.js','text/javascript']),
]);

export function serve(port = 0) {
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    try {
      if (!files.has(path)) throw new Error('Not found');
      const file = path === '/' ? 'index.html' : path.slice(1);
      const data = await readFile(new URL(file, root));
      res.writeHead(200, {'Content-Type': files.get(path), 'Content-Length':data.length, 'Cache-Control':'no-store'});
      res.end(data);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({server, url:'http://127.0.0.1:' + server.address().port + '/'}));
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const {url} = await serve(Number(process.env.PORT || 4173));
  console.log('Blood Web Devtools demo at ' + url);
}
