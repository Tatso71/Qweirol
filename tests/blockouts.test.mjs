import assert from 'node:assert/strict';
import {once} from 'node:events';
import {copyFile,mkdtemp,writeFile} from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {openArchive} from '../archive.mjs';
import {imageService} from '../images.mjs';
import {blockoutService,validatePlan} from '../blockouts.mjs';

test('La descrizione ammette solo forme supportate con assi e dimensioni validi',()=>{
  const part={shape:'ellipsoid',start:[0,0,0],end:[0,0,1],width:.2,depth:.3,tipRatio:1};
  const plan={parts:[{...part,name:'Corpo'},{...part,name:'Testa'}]};
  assert.equal(validatePlan(plan),plan);
  for(const change of [{name:'Corpo'},{shape:'script'},{end:[0,0,0]},{width:-1},{start:[0,Infinity,0]}]){
    assert.throws(()=>validatePlan({parts:[plan.parts[0],{...plan.parts[1],...change}]}));
  }
});

test('Conferma le tre viste correnti, scarta lavori superati e conserva la bozza in revisione',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'qweirol-blockouts-test-'));
  const archive=openArchive(dir),images=imageService(dir);
  let builds=0,started,release;
  const waiting=new Promise(r=>started=r),resume=new Promise(r=>release=r);
  const blockouts=blockoutService(dir,async(out,p,input)=>{
    builds++;
    assert.deepEqual(Object.keys(input),['concept','front','side','back']);
    if(builds===1){started();await resume;}
    await copyFile(new URL('../studio/cartografo.glb',import.meta.url),path.join(out,'blockout.glb'));
    await writeFile(path.join(out,'blockout.blend'),'test');
  });
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const handle=url.pathname.startsWith('/api/items')?archive:url.pathname.startsWith('/api/images')?images:blockouts;
    return handle(req,res,url);
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
  const origin='http://127.0.0.1:'+server.address().port,route='/api/blockouts/example';
  const send=(url,data,method='POST')=>fetch(origin+url,{method,headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
  const get=()=>fetch(origin+'/api/items/example').then(r=>r.json());
  const img=data=>send('/api/images/project/example',data);
  await send('/api/items/example',{id:'example',kind:'project',name:'Prova',stage:1,version:0},'PUT');
  const image='data:image/png;base64,YQ==';
  const winner=(await(await img({op:'import',image})).json()).id;
  await img({op:'winner',source:winner});
  const approve=async()=>send(route,{winner,views:(await get()).technicalViews});
  assert.equal((await approve()).status,409);
  for(const angle of ['front','side','back'])await img({op:'import-view',angle,source:winner,image});
  const stale=approve();await waiting;
  assert.equal((await approve()).status,409);
  await img({op:'import-view',angle:'side',source:winner,image});release();
  assert.equal((await stale).status,409);assert.equal((await get()).stage,2);
  assert.equal((await approve()).status,201);
  const draft=await get();assert.equal(draft.stage,3);assert.equal(draft.base,'blockout');
  assert.equal((await fetch(origin+'/api/blockouts/'+draft.blockoutId)).status,200);
  assert.equal((await approve()).status,200);assert.equal(builds,2);
  await img({op:'import-view',angle:'back',source:winner,image});
  assert.equal((await get()).stage,2);assert.equal((await send(route,{winner,views:draft.technicalViews})).status,409);
  assert.equal((await approve()).status,201);assert.notEqual((await get()).blockoutId,draft.blockoutId);
  assert.equal((await fetch(origin+'/api/blockouts/'+draft.blockoutId)).status,200);
});
