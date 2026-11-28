import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';

const root = path.dirname(fileURLToPath(import.meta.url));
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.ts':'text/javascript','.glb':'model/gltf-binary'};
const routes = [['/addons/','node_modules/three/examples/jsm'],['/lib/','node_modules/three/build'],['/','studio']];
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    const [prefix,folder] = routes.find(([p]) => url.pathname.startsWith(p));
    const base = path.join(root,folder);
    const name = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html';
    const file = path.resolve(base,name === 'app.js' && folder === 'studio' ? 'app.ts' : name);
    if (!file.startsWith(base+path.sep) || !types[path.extname(file)]) throw Error();
    let body = await readFile(file);
    if (path.extname(file)==='.ts') body = stripTypeScriptTypes(body.toString());
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache'});
    res.end(body);
  } catch { res.writeHead(404); res.end('Risorsa non disponibile'); }
});
server.listen(4173,'127.0.0.1',()=>console.log('Qweirol: http://127.0.0.1:4173'));
