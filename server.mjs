import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { openArchive } from './archive.mjs';
import { imageService } from './images.mjs';
import { blockoutService } from './blockouts.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const directory=process.env.QWEIROL_DATA || path.join(root,'data');
const archive=openArchive(directory);
const images=imageService(directory);
const blockouts=blockoutService(directory);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.ts':'text/javascript','.glb':'model/gltf-binary','.jpg':'image/jpeg'};
const routes = [['/addons/','node_modules/three/examples/jsm'],['/lib/','node_modules/three/build'],['/','studio']];
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    if(url.pathname.startsWith('/api/images/'))return await images(req,res,url);
    if(url.pathname.startsWith('/api/blockouts/'))return await blockouts(req,res,url);
    if (/^\/api\/items(?:\/|$)/.test(url.pathname)) return await archive(req,res,url);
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
const port=Number(process.env.QWEIROL_PORT || 4173);
server.listen(port,'127.0.0.1',()=>console.log('Qweirol: http://127.0.0.1:'+port));
