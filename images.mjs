import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import {codexImages} from './codex-images.mjs';

const angles={front:'frontale',side:'profilo sinistro',back:'posteriore'};
const model=process.env.QWEIROL_IMAGE_MODEL||'gpt-image-2';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const media=id=>'/api/images/media/'+id;

async function providerError(response){
  const detail=(await response.json().catch(()=>null))?.error;
  const reasons=[detail?.code,detail?.type];
  const has=(...codes)=>codes.some(c=>reasons.includes(c));
  if(has('insufficient_quota','credit_balance_exhausted','billing_hard_limit_reached','usage_limit_reached')){
    const code=reasons.find(c=>['insufficient_quota','credit_balance_exhausted','billing_hard_limit_reached','usage_limit_reached'].includes(c));
    return fail(429,`Quota API non disponibile (${code}). Controlla saldo e limite di spesa dell’organizzazione API a cui appartiene la chiave.`);
  }
  if(response.status===429){
    if(has('rate_limit_exceeded','rate_limit_error','rate_limit_reached')||(!detail?.code && /rate.limit reached|requests per min|images per min/i.test(detail?.message||''))){
      const wait=Number(response.headers.get('retry-after'));
      const advice=wait>0 && Number.isFinite(wait)?`Riprova tra ${Math.ceil(wait)} secondi.`:'Attendi prima di riprovare.';
      return fail(429,'Limite temporaneo di frequenza delle richieste API. '+advice+' Puoi provare con una sola proposta.');
    }
    return fail(429,'OpenAI ha risposto HTTP 429 senza una causa riconosciuta. Controlla saldo e limiti API.');
  }
  const msg={401:'Chiave OpenAI non valida.',403:'Il progetto API non ha accesso al modello immagini.',400:'OpenAI ha rifiutato la richiesta. Controlla prompt, immagine e modello configurato.'};
  return fail(502,msg[response.status]||'OpenAI non ha completato la generazione. Riprova più tardi.');
}

export async function openaiImages({key,prompt,source,count},send=fetch){
  const fields={model,prompt,n:count,size:'1024x1024',quality:'medium',output_format:'png'};
  const headers={Authorization:'Bearer '+key};let body;
  if(source){
    body=new FormData();
    for(const [k,v] of Object.entries(fields))body.set(k,String(v));
    body.append('image[]',new Blob([source.bytes],{type:source.mime}),'reference.'+source.mime.split('/')[1]);
  }else{headers['Content-Type']='application/json';body=JSON.stringify(fields);}
  const response=await send('https://api.openai.com/v1/images/'+(source?'edits':'generations'),{method:'POST',headers,body,signal:AbortSignal.timeout(480000)});
  if(!response.ok)throw await providerError(response);
  const result=await response.json();
  if(!Array.isArray(result.data)||result.data.length!==count||result.data.some(d=>!d.b64_json))throw fail(502,'Risposta immagini incompleta.');
  return result.data.map(d=>({bytes:Buffer.from(d.b64_json,'base64'),mime:'image/png'}));
}

export function imageService(directory,generate=openaiImages,generateWithCodex=codexImages){
  const db=new DatabaseSync(path.join(directory,'qweirol.sqlite3'));
  db.exec(`CREATE TABLE IF NOT EXISTS studio_images(id TEXT PRIMARY KEY,project TEXT NOT NULL,
    role TEXT NOT NULL,parent TEXT,angle TEXT,prompt TEXT,model TEXT,mime TEXT NOT NULL,bytes BLOB NOT NULL);
    CREATE INDEX IF NOT EXISTS studio_images_project ON studio_images(project,role)`);
  let key=process.env.OPENAI_API_KEY||'';
  const busy=new Set();
  const getProject=id=>{
    const row=db.prepare("SELECT content,version FROM studio_items WHERE id=? AND kind='project'").get(id);
    if(!row)throw fail(404,'Progetto non trovato.');
    return {...JSON.parse(row.content),version:row.version};
  };
  function updateProject(p){
    db.prepare('UPDATE studio_items SET version=version+1,content=?,updated=CURRENT_TIMESTAMP WHERE id=?').run(JSON.stringify(p),p.id);
  }
  const getImage=id=>db.prepare('SELECT * FROM studio_images WHERE id=?').get(id||'');
  function addImage(project,role,parent,angle,prompt,result,provider){
    const id=randomUUID();
    db.prepare('INSERT INTO studio_images VALUES(?,?,?,?,?,?,?,?,?)').run(id,project,role,parent??null,angle??null,prompt,provider,result.mime,result.bytes);
    return id;
  }
  return async(req,res,url)=>{
    const reply=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
    try{
      const host=req.headers.host;
      if(!['localhost','127.0.0.1'].some(h=>host===h+':'+req.socket.localPort))throw fail(403,'Host non valido.');
      const [, , ,route,id]=url.pathname.split('/');
      if(req.method==='GET'&&route==='media'){
        const img=getImage(id);if(!img)throw fail(404,'Immagine non trovata.');
        res.writeHead(200,{'Content-Type':img.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=86400'});return res.end(Buffer.from(img.bytes));
      }
      if(req.method==='GET'&&route==='project'){
        const p=getProject(id);
        const images=db.prepare("SELECT id,parent FROM studio_images WHERE project=? AND role='concept' ORDER BY rowid").all(id);
        return reply(200,{configured:!!key,model,busy:busy.has(id),images,winner:p.winnerId||null,views:p.technicalViews||{}});
      }
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')throw fail(403,'Richiesta locale non valida.');
      let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;if(raw.length>6000000)throw fail(413,'Immagine troppo grande.');}
      let data;try{data=JSON.parse(raw);}catch{throw fail(400,'Dati non validi.');}
      if(route==='connect'){
        if(typeof data.key!=='string'||!/^sk-[A-Za-z0-9_-]{12,}$/.test(data.key.trim()))throw fail(400,'Inserisci una chiave API OpenAI valida.');
        key=data.key.trim();return reply(200,{configured:true});
      }
      if(route!=='project')throw fail(404,'Percorso non trovato.');
      const p=getProject(id), {op}=data;
      if(busy.has(id))throw fail(409,'Generazione in corso per questo progetto.');
      const source=getImage(data.source);
      if(['variants','winner'].includes(op)&&(!source||source.project!==id||source.role!=='concept'))throw fail(400,'Seleziona una proposta di questo progetto.');
      if(op==='winner'){
        if(p.winnerId!==source.id){p.technicalViews={};p.winnerId=source.id;p.conceptImage=media(source.id);p.stage=2;}
        p.stage=Math.max(2,p.stage);updateProject(p);return reply(200,{});
      }
      if(op==='import'||op==='import-view'){
        const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(data.image||'');
        if(!match)throw fail(400,'Scegli un file PNG, JPEG o WebP.');
        const isView=op==='import-view';
        if(isView&&(!p.winnerId||data.source!==p.winnerId||!Object.hasOwn(angles,data.angle)))throw fail(409,'Scegli il vincitore prima delle viste tecniche.');
        if(!isView&&data.source&&(!source||source.project!==id||source.role!=='concept'))throw fail(400,'Proposta di partenza non valida.');
        db.exec('BEGIN IMMEDIATE');
        try{
          const imported=addImage(id,isView?'view':'concept',data.source,isView?data.angle:null,'Importazione',{bytes:Buffer.from(match[2],'base64'),mime:'image/'+match[1]},'local');
          if(isView){(p.technicalViews??={})[data.angle]=media(imported);p.stage=2;updateProject(p);}
          db.exec('COMMIT');return reply(200,{id:imported});
        }catch(e){db.exec('ROLLBACK');throw e;}
      }
      if(!['generate','variants','view'].includes(op))throw fail(400,'Operazione non valida.');
      const winner=getImage(p.winnerId);
      if(op==='view'&&(!winner||!Object.hasOwn(angles,data.angle)||data.source!==winner.id))throw fail(409,'Scegli il vincitore prima delle viste tecniche.');
      const provider=data.provider??'codex';
      if(!['codex','api'].includes(provider))throw fail(400,'Generatore non riconosciuto.');
      if(provider==='api'&&!key)throw fail(503,'Collega una chiave API oppure scegli Codex ImageGen.');
      const instructions=String(data.instructions||'').trim().slice(0,4000);
      const brief=[p.prompt,p.usage,'Profilo visivo '+p.profile].filter(Boolean).join('\n');
      if(!p.prompt?.trim())throw fail(400,'Completa il prompt nel brief.');
      const prompt=op==='view'?`Crea una singola vista ${angles[data.angle]} per il modellatore 3D del personaggio allegato. Figura intera centrata, posa neutra riproducibile, proiezione ortografica, fondo uniforme, luce diffusa. Conserva esattamente identità, proporzioni, materiali, lato anatomico degli accessori e colori. Nessuna scritta, nessun collage.`:
        [op==='variants'?'Crea una variante del concept allegato. Mantieni gli elementi richiesti nel brief.':'Proponi un concept originale del personaggio per un videogioco.',
          'Un solo personaggio a figura intera per immagine, silhouette leggibile, presentazione artistica. Nessuna tavola tecnica, nessun testo.',brief,instructions].join('\n');
      busy.add(id);
      try{
        const input={prompt,count:op==='view'?1:op==='variants'?2:data.count===1?1:3,source:op==='view'?winner:op==='variants'?source:null};
        const results=provider==='codex'?await generateWithCodex(input):await generate({...input,key});
        db.exec('BEGIN IMMEDIATE');
        try{
          const latest=getProject(id);
          const ids=results.map(img=>addImage(id,op==='view'?'view':'concept',op==='view'?winner.id:source?.id,data.angle,prompt,img,provider==='codex'?'codex-imagegen':model));
          if(op==='view'&&latest.winnerId===winner.id){(latest.technicalViews??={})[data.angle]=media(ids[0]);latest.stage=2;updateProject(latest);}
          db.exec('COMMIT');return reply(200,{ids});
        }catch(e){db.exec('ROLLBACK');throw e;}
      }finally{busy.delete(id);}
    }catch(e){reply(e.status||502,{error:e.status?e.message:'Il servizio immagini non è raggiungibile. Verifica la connessione e riprova.'});}
  };
}
