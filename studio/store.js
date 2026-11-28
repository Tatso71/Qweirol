export const stages=['Brief','Concept','Reference','Modellazione','Mappatura UV','Texture e shader'];
export const defaults={name:'',prompt:'',usage:'',profile:'PS2',variant:0,revision:1,edits:{},notes:[],strokes:[],mirror:'off',stage:0,base:'neutral'};
export const demo={name:'Il Cartografo',prompt:'Un viandante con cappuccio, mantella e custodia per le mappe.',usage:'Esplora a piedi e trasporta mappe nello zaino.',base:'demo',stage:3};
export const state=structuredClone(defaults);
export function fresh(values={}){return {...structuredClone(defaults),...structuredClone(values),id:crypto.randomUUID(),version:0,kind:'project'};}
export async function read(id=''){
  const r=await fetch('/api/items'+(id?'/'+encodeURIComponent(id):''));
  if(!r.ok)throw Error('Archivio locale non disponibile');return r.json();
}
let pending=Promise.resolve();
export function save(item=state){
  const snapshot=structuredClone(item);
  const task=pending.then(async()=>{
    snapshot.version=item.version;
    const r=await fetch('/api/items/'+item.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});
    if(!r.ok)throw Error(r.status===409?'Versione cambiata. Ricarica prima di modificare.':'Salvataggio non riuscito');
    item.version=(await r.json()).version;
  });
  pending=task.catch(()=>{});return task;
}
export const link=(id,step)=>'/?project='+encodeURIComponent(id)+(step==null?'':'&step='+step);
export function element(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;}
export function action(label,fn,cls='light'){const b=element('button',label,cls);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){alert(e.message);}finally{b.disabled=false;}};return b;}
