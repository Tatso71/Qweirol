import {element,action,link,state} from './store.js';

const phases=[
  ['prepare','Preparazione dei file'],
  ['analysis','Lettura delle reference con Codex'],
  ['geometry','Costruzione della figura in Blender'],
  ['save','Verifica e salvataggio della bozza']
];

export async function productionStatus(id){
  const response=await fetch('/api/blockouts/'+encodeURIComponent(id)+'/status',{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Stato della produzione non disponibile.');
  return response.json();
}

function duration(ms){
  const seconds=Math.max(0,Math.round(ms/1000));
  return seconds>=60?Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s':seconds+' s';
}

export function showProduction(panel,initial){
  const title=element('h2','Bozza 3D in produzione'),activity=element('p',null,'productionActivity');
  activity.setAttribute('role','status');
  const steps=element('ol',null,'productionSteps');
  const items=phases.map(([,label])=>element('li',label));steps.append(...items);
  const timing=element('p',null,'productionTime'),connection=element('p',null,'muted');
  const retry=action('Rivedi le reference e riprova',()=>location.assign(link(state.id,2)));
  retry.hidden=true;
  panel.append(title,activity,steps,timing,connection,retry);
  let job=initial;
  function clock(){
    const elapsed=(job.finished??Date.now())-job.started;
    const time='Tempo trascorso · '+duration(elapsed);
    if(job.state==='failed'){timing.textContent=time;return;}
    if(!job.estimateMs){timing.textContent=time+' · Prima bozza: la lettura delle immagini può richiedere alcuni minuti.';return;}
    const remaining=job.estimateMs-elapsed;
    timing.textContent=time+(remaining>0?' · Attesa stimata: circa '+duration(Math.ceil(remaining/10000)*10000):' · La lavorazione sta superando la stima iniziale di '+duration(job.estimateMs)+'.');
  }
  function render(){
    const current=phases.findIndex(([key])=>key===job.phase);
    const failed=job.state==='failed';
    title.textContent=failed?'Produzione interrotta':'Bozza 3D in produzione';
    const label=failed?job.error:'Fase '+(current+1)+' di '+phases.length+' · '+phases[current][1];
    if(activity.textContent!==label)activity.textContent=label;
    items.forEach((item,i)=>{
      item.className=i<current?'done':i===current?(failed?'failed':'working'):'';
      if(i===current)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');
    });
    retry.hidden=!failed;clock();
  }
  render();
  if(job.state==='failed')return;
  const timer=setInterval(clock,1000);
  async function poll(){
    try{
      const next=await productionStatus(state.id);
      if(next.state==='ready'||next.state==='idle'){
        clearInterval(timer);location.replace(link(state.id,next.state==='ready'?3:undefined));return;
      }
      job=next;connection.textContent='';render();
      if(job.state==='failed'){clearInterval(timer);return;}
    }catch{connection.textContent='Connessione al server interrotta. Nuovo controllo automatico in corso…';}
    setTimeout(poll,1500);
  }
  setTimeout(poll,1000);
}
