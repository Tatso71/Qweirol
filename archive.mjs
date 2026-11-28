import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export function openArchive(directory) {
  mkdirSync(directory, {recursive:true});
  const db = new DatabaseSync(path.join(directory,'qweirol.sqlite3'));
  db.exec(`CREATE TABLE IF NOT EXISTS studio_items (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, content TEXT NOT NULL,
    version INTEGER NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  return async (req,res,url) => {
    const reply=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
    if (!['127.0.0.1','localhost'].some(host=>req.headers.host===host+':'+req.socket.localPort)) return reply(403,{});
    const id=url.pathname.slice('/api/items'.length).replace(/^\//,'');
    if (id && !/^[a-zA-Z0-9-]{1,80}$/.test(id)) return reply(400,{});
    if (req.method==='GET') {
      if (!id) return reply(200,db.prepare("SELECT id,kind,json_extract(content,'$.name') AS name,json_extract(content,'$.stage') AS stage,updated FROM studio_items ORDER BY updated DESC,rowid DESC").all());
      const row=db.prepare('SELECT * FROM studio_items WHERE id=?').get(id);
      return row ? reply(200,{...JSON.parse(row.content),id,version:row.version,kind:row.kind}) : reply(404,{});
    }
    if(req.method!=='PUT'||!id||req.headers['content-type']!=='application/json'||(req.headers.origin && req.headers.origin!=='http://'+req.headers.host))return reply(403,{});
    let body='';
    req.setEncoding('utf8');
    for await(const chunk of req){body+=chunk;if(body.length>6_000_000)return reply(413,{});}
    let data;try{data=JSON.parse(body);}catch{return reply(400,{});}
    if(!data || typeof data.name!=='string'||!['project','reference'].includes(data.kind))return reply(400,{});
    const row=db.prepare('SELECT version,kind FROM studio_items WHERE id=?').get(id);
    if((row?.version??0)!==data.version || row?.kind==='reference')return reply(409,{});
    const version=data.version+1;
    db.prepare(`INSERT INTO studio_items(id,kind,content,version) VALUES(?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET content=excluded.content,version=excluded.version,updated=CURRENT_TIMESTAMP`).run(id,data.kind,body,version);
    return reply(200,{version});
  };
}
