import {imagePanel} from './concepts.js';
import {productionStatus,showProduction} from './production.js';
import {state,fresh,demo,save,read,link,stages,element,action} from './store.js';
const main=document.querySelector('main'), root=document.querySelector('#library');
main.hidden=true;root.hidden=false;
const params=new URLSearchParams(location.search);
const go=url=>location.assign(url);
function heading(kicker,title){root.replaceChildren(element('small',kicker),element('h1',title));}
function row(parent,title,sub,label,fn){
  const r=element('div',null,'projectRow'),t=element('div');t.append(element('strong',title),element('p',sub,'muted'));r.append(t,action(label,fn));parent.append(r);
}
async function create(values,step){
  const p=fresh(values);await save(p);go(link(p.id,step));
}
async function home(){
  heading('CHARACTER STUDIO','I miei progetti');
  const bar=element('div',null,'actions');bar.append(action('Nuovo progetto',()=>go('/?new=1'),'accent'));root.append(bar);
  const old=localStorage.getItem('qweirol.gui.v1');
  if(old){const id='legacy-cartografo';if(!(await read()).some(i=>i.id===id)){const item=fresh({...demo,...JSON.parse(old)});item.id=id;await save(item);}}
  const items=await read();
  for(const [kind,label] of [['project','Progetti salvati'],['reference','Libreria dei personaggi di riferimento']]){
    const panel=element('section',null,'projectPanel');panel.append(element('h2',label));root.append(panel);
    const matches=items.filter(i=>i.kind===kind);
    if(!matches.length)panel.append(element('p',kind==='project'?'I tuoi progetti appariranno qui dopo il primo salvataggio.':'Salva un personaggio dal modello 3D per riutilizzarlo in altri progetti.','muted'));
    for(const item of matches)row(panel,item.name,kind==='project'?stages[item.stage]:'Copia indipendente',''+(kind==='project'?'Riprendi':'Usa come base'),async()=>{
      if(kind==='project')go(link(item.id));else await fromRef(item);
    });
  }
  const sample=element('section',null,'sample'),image=element('img');image.src='/concept-0.jpg';image.alt='Il Cartografo, personaggio dimostrativo';
  const info=element('div');info.append(element('small','DEMO'),element('h2','Il Cartografo'),element('p','Apri una copia per provare subito la revisione 3D.','muted'),action('Apri demo',()=>create(demo)));
  sample.append(image,info);root.append(sample);
}
async function fromRef(item){
  const ref=await read(item.id);
  await create({...ref,name:'Studio da '+ref.name,sourceRef:item.id,stage:0,notes:[],previous:null,revision:1},0);
}
function workflow(step,job){
  heading('PROGETTO',state.name||'Nuovo progetto');
  const nav=element('nav');stages.forEach((s,i)=>{const b=action((i+1)+' · '+s,()=>go(link(state.id,i)),i===step?'active':'');b.disabled=i>state.stage||!state.version||i===step||job?.state==='running';nav.append(b);});root.append(nav);
  const panel=element('section',null,'projectPanel');root.append(panel);
  if(job){showProduction(panel,job);return;}
  if(step===0){
    panel.innerHTML='<h2>Brief del personaggio</h2><form><label>Nome del progetto<input name="name" maxlength="70" required></label><label>Prompt visivo<textarea name="prompt" rows="3" required></textarea></label><label>Casi d’uso<textarea name="usage" rows="2"></textarea></label><label>Profilo visivo<select name="profile"><option>PS1</option><option>PS2</option><option>PS3</option></select></label><div class="actions"><button class="accent">Salva e vai ai concept</button></div></form>';
    const form=panel.querySelector('form');for(const k of ['name','prompt','usage','profile'])form.elements[k].value=state[k];
    form.onsubmit=async e=>{e.preventDefault();const values=Object.fromEntries(new FormData(form));if(!values.name.trim()||!values.prompt.trim())return;
      const b=form.querySelector('button');b.disabled=true;try{Object.assign(state,values,{stage:Math.max(state.stage,1)});await save();go(link(state.id,1));}catch(err){alert(err.message);b.disabled=false;}};
  }else if(step===1){
    panel.append(element('h2','Scegli il concept'));
    void imagePanel(panel,1);
  }else{
    panel.append(element('h2','Viste tecniche per il modeler'));
    const handoff=element('section');handoff.hidden=true;
    void imagePanel(panel,2,ready=>{handoff.hidden=!ready;});
    panel.append(handoff);
    const status=element('p',null,'imageStatus');status.setAttribute('role','status');
    handoff.append(action('Approva le viste e genera la bozza 3D',async()=>{
      const controls=panel.querySelector('.imageControls');
      if(controls.disabled)return;
      controls.disabled=true;
      status.textContent='Codex interpreta le viste. Blender costruisce la figura intera per la tua revisione…';
      try{
        const response=await fetch('/api/blockouts/'+encodeURIComponent(state.id),{method:'POST',headers:{'Content-Type':'application/json',Prefer:'respond-async'},
          body:JSON.stringify({winner:state.winnerId,views:state.technicalViews})});
        const result=await response.json();
        if(!response.ok)throw Error(result.error||'Generazione della bozza non riuscita.');
        go(link(state.id,3));
      }catch(e){status.textContent=e.message;}finally{controls.disabled=false;}
    },'accent'),status);
    for(const ref of availableRefs)row(handoff,ref.name,'Personaggio di riferimento','Usa questa base',async()=>{
      if((state.notes.length || state.strokes.length || Object.keys(state.edits).length) && !confirm('Sostituire il modello e i suoi ritocchi in questo progetto?'))return;
      const source=await read(ref.id);Object.assign(state,{base:source.base,blockoutId:source.blockoutId,variant:source.variant,edits:structuredClone(source.edits),strokes:structuredClone(source.strokes??[]),uvScale:source.uvScale,finish:structuredClone(source.finish??{}),sourceRef:ref.id,previous:null,notes:[],revision:1,stage:3});await save();go(link(state.id,3));
    });
  }
}
let availableRefs=[];
try{
  if(params.has('new')){Object.assign(state,fresh());workflow(0);}
  else if(params.has('project')){
    const job=await productionStatus(params.get('project'));
    Object.assign(state,await read(params.get('project')));
    const step=Math.max(0,Math.min(state.stage,params.has('step')?Number(params.get('step'))||0:state.stage));
    if(job.state==='running'||(job.state==='failed'&&(!params.has('step')||Number(params.get('step'))>=3)))workflow(3,job);
    else if(step>=3){root.hidden=true;main.hidden=false;await import('/app.js');}
    else{if(step===2)availableRefs=(await read()).filter(i=>i.kind==='reference');workflow(step);}
  }else await home();
}catch(e){root.hidden=false;main.hidden=true;heading('STUDIO LOCALE','Impossibile aprire il progetto');root.append(element('p',e.message),action('Torna ai progetti',()=>go('/')));}
