import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {openArchive} from '../archive.mjs';
import {imageService,openaiImages} from '../images.mjs';

test('Distingue quota e frequenza senza attribuire una causa a un 429 generico',async()=>{
  for(const [detail,expected] of [[{code:'insufficient_quota'},/Quota API non disponibile/],[{type:'credit_balance_exhausted'},/Quota API non disponibile/],[{code:'rate_limit_exceeded',type:'images'},/tra 17 secondi/],[{},/senza una causa riconosciuta/]]){
    await assert.rejects(openaiImages({key:'test',prompt:'test',count:1},async()=>Response.json({error:detail},{status:429,headers:{'retry-after':'17'}})),expected);
  }
});
test('Il provider usa generations per i concept ed edits con il file sorgente per le varianti',async()=>{
  const source={bytes:Buffer.from('source'),mime:'image/png'};
  for(const edit of [false,true]){
    const result=await openaiImages({key:'test',prompt:'Personaggio',count:2,source:edit?source:null},async(url,init)=>{
      assert.equal(url,'https://api.openai.com/v1/images/'+(edit?'edits':'generations'));
      if(edit){assert.equal(await init.body.get('image[]').text(),'source');assert.equal(init.body.get('n'),'2');}
      else{assert.equal(JSON.parse(init.body).n,2);}
      return Response.json({data:[{b64_json:'YQ=='},{b64_json:'Yg=='}]});
    });
    assert.deepEqual(result.map(i=>i.bytes.toString()),['a','b']);
  }
});
test('Galleria persistente, varianti con genitore e viste riservate al vincitore',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'qweirol-images-')),archive=openArchive(dir),calls=[];
  const apiCalls=[];
  const handle=imageService(dir,async req=>{apiCalls.push(req);return [{mime:'image/png',bytes:Buffer.from('api image')}];},async req=>{
    assert.equal('key' in req,false);calls.push(req);
    return Array.from({length:req.count},(_,i)=>({mime:'image/png',bytes:Buffer.from('image '+i)}));
  });
  const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');return (u.pathname.startsWith('/api/images')?handle:archive)(req,res,u);});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const origin='http://127.0.0.1:'+server.address().port,project='/api/images/project/p';
  const send=(route,body,method='POST')=>fetch(origin+route,{method,headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const item=()=>fetch(origin+'/api/items/p').then(r=>r.json());
  await send('/api/items/p',{id:'p',kind:'project',version:0,stage:1,name:'Test',prompt:'mantello rame',profile:'PS1'},'PUT');
  assert.equal((await send(project,{op:'view',angle:'front'})).status,409);
  const proposals=(await(await send(project,{op:'generate'})).json()).ids;
  assert.equal(proposals.length,3);assert.match(calls[0].prompt,/mantello rame/);
  const variants=(await(await send(project,{op:'variants',source:proposals[1],instructions:'cambia il cappello'})).json()).ids;
  assert.equal(variants.length,2);assert.match(calls.at(-1).prompt,/cambia il cappello/);assert.equal(calls.at(-1).source.id,proposals[1]);
  await send(project,{op:'winner',source:variants[0]});assert.equal(calls.length,2);
  assert.equal((await send(project,{op:'view',angle:'back',source:proposals[1]})).status,409);
  for(const angle of ['front','side','back'])assert.equal((await send(project,{op:'view',angle,source:variants[0]})).status,200);
  assert.equal(calls.at(-1).source.id,variants[0]);assert.equal(Object.keys((await item()).technicalViews).length,3);
  const gallery=await(await fetch(origin+project)).json();assert.equal(gallery.images.length,5);
  await send(project,{op:'winner',source:proposals[2]});assert.deepEqual((await item()).technicalViews,{});
  const image='data:image/png;base64,YQ==';
  assert.equal((await send(project,{op:'import-view',source:variants[0],angle:'side',image})).status,409);
  assert.equal((await send(project,{op:'import-view',source:proposals[2],angle:'front',image})).status,200);
  assert.ok((await item()).technicalViews.front);
  const variant=await(await send(project,{op:'import',source:proposals[2],image})).json();
  assert.equal((await(await fetch(origin+project)).json()).images.find(i=>i.id===variant.id).parent,proposals[2]);
  assert.equal(await(await fetch(origin+'/api/images/media/'+proposals[0])).text(),'image 0');
  assert.equal(apiCalls.length,0);
  await send('/api/images/connect',{key:'sk-test-local-123456789'});
  assert.equal((await send(project,{op:'generate',provider:'api',count:1})).status,200);
  assert.equal(apiCalls.length,1);
});
