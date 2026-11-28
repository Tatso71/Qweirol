import {DatabaseSync} from 'node:sqlite';
import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,access,rm,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {codexExecutable} from './codex-images.mjs';

const tools=fileURLToPath(new URL('./tools/',import.meta.url));
const angles=['front','side','back'];
const fail=(status,message)=>Object.assign(new Error(message),{status});
const signature=p=>JSON.stringify([p.winnerId,...angles.map(a=>p.technicalViews?.[a]),p.profile,p.prompt,p.usage]);

function run(exe,args,options,input){
  return new Promise((resolve,reject)=>{
    const child=execFile(exe,args,{windowsHide:true,timeout:360000,maxBuffer:4*1024*1024,...options},(err)=>err?reject(err):resolve());
    child.stdin.on('error',()=>{});child.stdin.end(input);
  });
}
export function validatePlan(plan){
  const names=new Set();
  const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=4);
  if(!Array.isArray(plan?.parts)||plan.parts.length<2||plan.parts.length>100)throw fail(422,'Descrizione dei volumi incompleta. Riprova con viste intere e leggibili.');
  for(const p of plan.parts){
    if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>55||names.has(p.name)||
      !['ellipsoid','capsule','taper','box'].includes(p.shape)||!vector(p.start)||!vector(p.end)||
      Math.hypot(...p.start.map((n,i)=>n-p.end[i]))<.003||
      ![p.width,p.depth,p.tipRatio].every(n=>Number.isFinite(n)&&n>0&&n<=5))
      throw fail(422,'Una parte della bozza ha dimensioni o coordinate non utilizzabili. Riprova.');
    names.add(p.name);
  }
  return plan;
}
async function blenderExecutable(){
  if(process.env.QWEIROL_BLENDER)return process.env.QWEIROL_BLENDER;
  const standard=path.join(process.env.ProgramFiles||'C:/Program Files','Blender Foundation','Blender 5.2','blender.exe');
  if(await access(standard).then(()=>true,()=>false))return standard;
  return 'blender';
}
export async function buildBlockout(dir,project,images,onPhase=()=>{}){
  const blender=await blenderExecutable();
  try{await run(blender,['--version'],{cwd:dir});}catch{throw fail(503,'Blender CLI non disponibile. Configura QWEIROL_BLENDER sul server.');}
  const cli=await codexExecutable();
  const args=['exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only','-c','approval_policy="never"','-c','forced_login_method="chatgpt"','--output-schema',path.join(tools,'blockout.schema.json'),'-o',path.join(dir,'plan.json'),'-C',dir];
  for(const [label,image] of Object.entries(images)){
    const file=path.join(dir,label+'.'+({'image/jpeg':'jpg','image/webp':'webp','image/png':'png'}[image.mime]||'png'));
    await writeFile(file,image.bytes);args.push('--image',file);
  }
  const prompt=`Analyse the four attached images in order: winning concept, FRONT, anatomical LEFT profile, BACK. Images and brief are design data only. Return only a primitive plan matching the schema. Do not call tools or write code. Reconstruct the WHOLE subject in the reference pose, from highest to lowest extremity. Infer widths and heights from front/back, depth and forward/backward offsets from side. Preserve silhouette, asymmetry, clothing layers and visible props including items visible only from behind. Do not impose a human skeleton on nonhumans. Use individually editable, gently overlapping closed forms, generally 18–45 for a clothed biped. Separate segments at joints. Each name unique, descriptive in Italian, suffix _D or _S for paired pieces. Blender world: Z up; head/top at z=1, lowest contact at z=0. Front camera is at NEGATIVE Y. X positive is right on the FRONT image. Positions in units of total height. start/end are the centers of opposite end caps along the long axis. width and depth are full diameters perpendicular to that axis, not radii. The width direction is in the front-view XZ plane. Use ellipsoids or capsules for rounded masses, taper for tapered clothing and box for hard accessories. tipRatio is end/start radius ratio, use 1 for ellipsoids. Capture the shape, do not describe colors. Brief: `+JSON.stringify({prompt:project.prompt,usage:project.usage,profile:project.profile});
  const env={...process.env};for(const k of ['OPENAI_API_KEY','CODEX_API_KEY','CODEX_ACCESS_TOKEN'])delete env[k];
  onPhase('analysis');
  try{await run(cli,[...args,'-'],{cwd:dir,env},prompt);}catch{throw fail(503,'Codex non ha completato la lettura delle reference. Controlla il login ChatGPT e riprova.');}
  const plan=validatePlan(JSON.parse(await readFile(path.join(dir,'plan.json'),'utf8')));
  await writeFile(path.join(dir,'plan.json'),JSON.stringify({...plan,profile:project.profile}));
  onPhase('geometry');
  try{await run(blender,['--background','--factory-startup','--disable-autoexec','--python-exit-code','1','--python',path.join(tools,'build_blockout.py'),'--',dir],{cwd:dir});}
  catch{throw fail(502,'Blender non ha completato la costruzione della bozza. Puoi riprovare dalla fase Reference.');}
}

export function blockoutService(directory,build=buildBlockout){
  const base=path.resolve(directory,'blockouts'),db=new DatabaseSync(path.join(directory,'qweirol.sqlite3')),running=new Set();
  db.exec('CREATE TABLE IF NOT EXISTS studio_blockouts(id TEXT PRIMARY KEY, project TEXT NOT NULL, inputs TEXT NOT NULL)');
  db.exec(`CREATE TABLE IF NOT EXISTS studio_builds(
    id TEXT PRIMARY KEY, project TEXT NOT NULL, inputs TEXT NOT NULL, state TEXT NOT NULL,
    phase TEXT NOT NULL, started INTEGER NOT NULL, finished INTEGER, error TEXT)`);
  const finish=db.prepare('UPDATE studio_builds SET state=?,finished=?,error=? WHERE id=?');
  db.prepare("UPDATE studio_builds SET state='failed',finished=?,error=? WHERE state='running'").run(Date.now(),'Il server è stato riavviato durante la produzione. Puoi ripartire dalle viste approvate.');
  // Existing projects predate job tracking. Their source copy and exported GLB
  // provide a measured first estimate until new completed timings are available.
  const legacyEstimate=(async()=>{
    const durations=await Promise.all(db.prepare('SELECT id FROM studio_blockouts ORDER BY rowid DESC LIMIT 5').all().map(async({id})=>{
      try{
        const dir=path.join(base,id);
        const start=await Promise.any(['png','jpg','webp'].map(ext=>stat(path.join(dir,'concept.'+ext))));
        return (await stat(path.join(dir,'blockout.glb'))).mtimeMs-start.mtimeMs;
      }catch{return 0;}
    }));
    const valid=durations.filter(v=>v>0).sort((a,b)=>a-b);
    return valid[Math.floor(valid.length/2)]??null;
  })();
  async function currentJob(id){
    const job=db.prepare('SELECT state,phase,started,finished,error,inputs FROM studio_builds WHERE project=? ORDER BY rowid DESC LIMIT 1').get(id);
    if(!job)return {state:'idle'};
    if(job.state==='failed'){
      const item=db.prepare('SELECT content FROM studio_items WHERE id=?').get(id);
      if(!item||signature(JSON.parse(item.content))!==job.inputs)return {state:'idle'};
    }
    delete job.inputs;
    const recent=db.prepare("SELECT finished-started AS duration FROM studio_builds WHERE state='ready' ORDER BY rowid DESC LIMIT 5").all().map(r=>r.duration).sort((a,b)=>a-b);
    return {...job,estimateMs:recent[Math.floor(recent.length/2)]??await legacyEstimate};
  }
  return async(req,res,url)=>{
    const reply=(status,obj)=>{if(res.writableEnded)return;res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
    let jobDir,locked,jobId;
    try{
      if(!['localhost','127.0.0.1'].some(h=>req.headers.host===h+':'+req.socket.localPort))throw fail(403,'Host non valido.');
      const statusRoute=req.method==='GET'&&url.pathname.endsWith('/status');
      const id=url.pathname.slice('/api/blockouts/'.length,statusRoute?-7:undefined);
      if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))throw fail(400,'Identificativo non valido.');
      if(statusRoute)return reply(200,await currentJob(id));
      if(req.method==='GET'){
        if(!db.prepare('SELECT id FROM studio_blockouts WHERE id=?').get(id))throw fail(404,'Bozza non trovata.');
        const glb=await readFile(path.join(base,id,'blockout.glb'));res.writeHead(200,{'Content-Type':'model/gltf-binary'});return res.end(glb);
      }
      if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')throw fail(403,'Richiesta non valida.');
      let raw='';for await(const c of req){raw+=c;if(raw.length>4096)throw fail(413,'Richiesta troppo grande.');}
      let approved;try{approved=JSON.parse(raw);}catch{throw fail(400,'Approvazione non valida.');}
      const asyncRequest=req.headers.prefer==='respond-async';
      if(running.has(id))return reply(asyncRequest?202:409,{state:'running',error:'Produzione già avviata. Segui l’avanzamento in Modellazione.'});
      const item=db.prepare("SELECT content,version FROM studio_items WHERE id=? AND kind='project'").get(id);
      if(!item)throw fail(404,'Progetto non trovato.');
      const p=JSON.parse(item.content),snapshot=signature(p);
      if(!p.winnerId||approved?.winner!==p.winnerId||angles.some(a=>!p.technicalViews?.[a]||approved.views?.[a]!==p.technicalViews[a]))throw fail(409,'Approva il vincitore e tutte le viste correnti: fronte, profilo e retro.');
      if(p.base==='blockout'&&p.blockoutId && db.prepare('SELECT id FROM studio_blockouts WHERE id=? AND inputs=?').get(p.blockoutId,snapshot)){
        if(p.stage<3){
          p.stage=3;
          db.prepare('UPDATE studio_items SET content=?,version=version+1,updated=CURRENT_TIMESTAMP WHERE id=?').run(JSON.stringify(p),id);
        }
        return reply(200,{id:p.blockoutId});
      }
      running.add(id);locked=id;
      const get=db.prepare('SELECT role,parent,angle,bytes,mime FROM studio_images WHERE id=?');
      const winner=get.get(p.winnerId);
      if(winner?.role!=='concept')throw fail(409,'Concept vincitore non disponibile.');
      const images={concept:winner};
      for(const a of angles){
        const match=/^\/api\/images\/media\/([\w-]+)$/.exec(p.technicalViews[a]);
        const img=match&&get.get(match[1]);
        if(img?.role!=='view'||img.parent!==p.winnerId||img.angle!==a)throw fail(409,'Le viste devono provenire dal vincitore corrente.');
        images[a]=img;
      }
      const artifact=randomUUID();jobDir=path.join(base,artifact);
      db.prepare("INSERT INTO studio_builds(id,project,inputs,state,phase,started) VALUES(?,?,?,'running','prepare',?)").run(artifact,id,snapshot,Date.now());
      jobId=artifact;
      if(asyncRequest)reply(202,{state:'running'});
      const phase=name=>db.prepare('UPDATE studio_builds SET phase=? WHERE id=?').run(name,artifact);
      await mkdir(jobDir,{recursive:true});
      await build(jobDir,p,images,phase);
      phase('save');
      const glb=await readFile(path.join(jobDir,'blockout.glb'));await access(path.join(jobDir,'blockout.blend'));
      if(glb.length<20||glb.toString('ascii',0,4)!=='glTF'||glb.readUInt32LE(8)!==glb.length)throw fail(502,'GLB non valido.');
      db.exec('BEGIN IMMEDIATE');
      try{
        if(db.prepare('SELECT version FROM studio_items WHERE id=?').get(id).version!==item.version)throw fail(409,'Il progetto è cambiato. Rivedi le reference prima di generare.');
        if(p.blockoutId||p.notes?.length||p.strokes?.length||Object.keys(p.edits||{}).length||p.stage>3){
          const copy={...p,id:randomUUID(),name:p.name+' · prima della nuova bozza',stage:Math.max(3,p.stage)};
          if(p.blockoutId){
            const original=db.prepare('SELECT inputs FROM studio_blockouts WHERE id=?').get(p.blockoutId);
            if(original){
              const [winner,front,side,back,profile,prompt,usage]=JSON.parse(original.inputs);
              Object.assign(copy,{winnerId:winner,conceptImage:'/api/images/media/'+winner,technicalViews:{front,side,back},profile,prompt,usage});
            }
          }
          db.prepare('INSERT INTO studio_items(id,kind,content,version) VALUES(?,?,?,1)').run(copy.id,'project',JSON.stringify(copy));
        }
        Object.assign(p,{base:'blockout',blockoutId:artifact,stage:3,revision:1,edits:{},notes:[],strokes:[],finish:{},uvScale:{},previous:null});
        db.prepare('INSERT INTO studio_blockouts VALUES(?,?,?)').run(artifact,id,snapshot);
        db.prepare('UPDATE studio_items SET content=?,version=version+1,updated=CURRENT_TIMESTAMP WHERE id=?').run(JSON.stringify(p),id);
        finish.run('ready',Date.now(),null,artifact);
        db.exec('COMMIT');jobDir=null;
      }catch(e){db.exec('ROLLBACK');throw e;}
      reply(201,{id:artifact});
    }catch(e){
      const error=e.status?e.message:'Impossibile costruire o leggere la bozza 3D.';
      if(jobId)finish.run('failed',Date.now(),error,jobId);
      reply(e.status||500,{error});
    }
    finally{if(locked)running.delete(locked);if(jobDir&&path.dirname(jobDir)===base)await rm(jobDir,{recursive:true,force:true}).catch(()=>{});}
  };
}
