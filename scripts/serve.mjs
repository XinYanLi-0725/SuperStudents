import {createServer} from 'node:http';
import {readFileSync, watch} from 'node:fs';
import {extname, resolve, sep} from 'node:path';
import {file} from './data.mjs';
import {build} from './build.mjs';

const types = {'.mjs':'text/javascript', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2',
  '.svg':'image/svg+xml', '.html':'text/html', '.txt':'text/plain'};
const port = Number(process.env.PORT || 4173);
const prefix = '/SuperStudents/';
build();
let timer;
for (const dir of ['data','site','archive']) {
  watch(file(dir), {recursive:true}, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { build(); } catch (e) { console.error(e.message); }
    }, 150);
  });
}
createServer((req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/' || path === prefix.slice(0,-1)) {
      res.writeHead(302, {Location:prefix}).end(); return;
    }
    if (!path.startsWith(prefix)) throw new Error();
    const name = resolve(file('dist'), path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''));
    const type = types[extname(name)];
    if (!type || !name.startsWith(file('dist') + sep)) throw new Error();
    const data = readFileSync(name);
    res.writeHead(200, {'Content-Type': type + '; charset=utf-8', 'Cache-Control':'no-store'}).end(data);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + prefix));
