import {state,element,link,read} from './store.js';

const angleNames={front:'Fronte',side:'Profilo sinistro',back:'Retro'};
const url=()=>'/api/images/project/'+encodeURIComponent(state.id);
const src=id=>'/api/images/media/'+id;
async function request(path,body){
  const response=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Operazione non riuscita');return data;
}
function picture(path,label){
  const im=element('img');im.src=path;im.alt=label;im.loading='lazy';return im;
}
async function importFile(file,options={}){
  const bitmap=await createImageBitmap(file);const c=document.createElement('canvas');
  const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
  c.width=bitmap.width*scale;c.height=bitmap.height*scale;c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
  return request(url(),{op:'import',...options,image:c.toDataURL('image/png')});
}
export async function imagePanel(panel,step,onReady=()=>{}){
  const container=element('section'),status=element('p',null,'imageStatus'),fields=element('fieldset',null,'imageControls');
  container.append(status,fields);panel.append(container);status.setAttribute('role','status');
  let chosen=null,draft='',working=false,info,provider=sessionStorage.getItem('qweirol.imageProvider')==='api'?'api':'codex';
  const generateImage=options=>request(url(),{...options,provider});
  function button(label,run,cls='light'){
    const b=element('button',label,cls);b.type='button';
    b.onclick=async()=>{if(working)return;working=true;fields.disabled=true;
      try{await run();}catch(e){status.textContent=e.message;}finally{working=false;fields.disabled=false;}};return b;
  }
  async function reload(message=''){
    info=await request(url());Object.assign(state,await read(state.id));render();status.textContent=message;
  }
  function connect(){
    const box=element('details');
    box.append(element('summary',info.configured?'Chiave API presente nella sessione':'Generazione automatica via API (opzionale)'));
    const label=element('label','Chiave API OpenAI'),input=element('input');input.type='password';input.autocomplete='off';input.spellcheck=false;label.append(input);
    box.append(label,element('p','La chiave rimane in memoria sul server locale fino alla sua chiusura. Le immagini usano il credito del progetto API.','muted'),
      button('Collega alla sessione',async()=>{const key=input.value.trim();input.value='';await request('/api/images/connect',{key});await reload('Chiave ricevuta. L’accesso alle immagini viene verificato durante la generazione.');}));fields.append(box);
  }
  function render(){
    fields.replaceChildren();
    const label=element('label','Generatore immagini'),selector=element('select');
    selector.add(new Option('Codex ImageGen · accesso ChatGPT','codex'));selector.add(new Option('OpenAI API · chiave personale','api'));
    selector.value=provider;selector.onchange=()=>{provider=selector.value;sessionStorage.setItem('qweirol.imageProvider',provider);render();};label.append(selector);fields.append(label);
    if(provider==='api')connect();else fields.append(element('p','Codex genera sul tuo account ChatGPT e aggiunge le immagini a questo progetto.','muted'));
    const unavailable=provider==='api'&&!info.configured;
    if(info.busy){fields.append(element('p','Generazione già in corso. Le immagini saranno salvate nella galleria.'),
      button('Aggiorna risultati',()=>reload()));return;}
    if(step===1){
      fields.append(element('h3','Proposte dal brief'),element('p',state.prompt,'muted'));
      const generate=button('Genera 3 proposte',async()=>{
        status.textContent='Generazione di tre concept in corso…';const out=await generateImage({op:'generate'});chosen=out.ids[0];await reload('Proposte ricevute: '+out.ids.length+' su 3.');
      },'accent');generate.disabled=unavailable;fields.append(generate);
      const single=button('Genera 1 proposta',async()=>{
        status.textContent='Generazione del concept in corso…';const out=await generateImage({op:'generate',count:1});chosen=out.ids[0];await reload('Proposta aggiunta alla galleria.');
      });single.disabled=unavailable;fields.append(single);
      const upload=element('details');upload.open=!info.images.length;upload.append(element('summary','Importa un concept esistente'));
      const file=element('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.setAttribute('aria-label','Importa concept');
      file.onchange=async()=>{if(!file.files[0])return;fields.disabled=true;try{chosen=(await importFile(file.files[0])).id;await reload('Concept importato.');}catch(e){status.textContent=e.message;}finally{fields.disabled=false;}};upload.append(file);
      if(state.conceptImage?.startsWith('data:image/')&&!info.images.length)upload.append(button('Recupera il concept del progetto',async()=>{chosen=(await request(url(),{op:'import',image:state.conceptImage})).id;await reload();}));
      if(state.base==='demo')for(const [i,label] of ['Terra rossa','Salvia','Crepuscolo'].entries())upload.append(button(label,async()=>{chosen=(await importFile(await(await fetch('/concept-'+i+'.jpg')).blob())).id;await reload();}));
      fields.append(upload);
      if(!info.images.length)return;
      chosen=chosen||info.winner||info.images[0].id;
      const grid=element('div',null,'imageGrid');
      info.images.forEach((img,i)=>{const label=(img.parent?'Variante ':'Proposta ')+(i+1)+(img.id===info.winner?' · Vincitore':'');
        const b=button('',async()=>{chosen=img.id;render();});b.className='imageChoice';b.setAttribute('aria-pressed',String(chosen===img.id));b.append(picture(src(img.id),label),element('span',label));grid.append(b);});fields.append(grid);
      const instruction=element('label','Cosa vuoi cambiare nella proposta selezionata?'),input=element('textarea');input.value=draft;input.oninput=()=>draft=input.value;instruction.append(input);
      const variant=button('Genera 2 varianti',async()=>{
        status.textContent='GPT Image sta elaborando le varianti della proposta selezionata…';
        const out=await generateImage({op:'variants',source:chosen,instructions:draft});chosen=out.ids[0];await reload('Varianti ricevute: '+out.ids.length+' su 2.');
      });variant.disabled=unavailable;
      const pick=element('label','Importa variante della proposta selezionata'),variantFile=element('input');variantFile.type='file';variantFile.accept=file.accept;pick.append(variantFile);
      variantFile.onchange=async()=>{if(!variantFile.files[0])return;fields.disabled=true;try{chosen=(await importFile(variantFile.files[0],{source:chosen})).id;await reload('Variante importata.');}catch(e){status.textContent=e.message;}finally{fields.disabled=false;}};
      fields.append(pick);
      fields.append(instruction,variant,button('Scegli come vincitore',async()=>{
        if(info.winner&&info.winner!==chosen&&!confirm('Cambiare il vincitore? Le sue viste tecniche andranno rigenerate.'))return;
        await request(url(),{op:'winner',source:chosen});location.href=link(state.id,2);
      },'accent'));
    }else{
      if(!info.winner){fields.append(button('Scegli il vincitore nella galleria',()=>location.assign(link(state.id,1))));onReady(false);return;}
      fields.append(element('h3','Concept vincitore'),picture(src(info.winner),'Concept vincitore'));
      async function views(angles){
        for(const angle of angles){status.textContent='Generazione vista · '+angleNames[angle];try{await generateImage({op:'view',source:info.winner,angle});}catch(e){await reload();throw e;}}
        await reload('Viste tecniche salvate nel progetto.');
      }
      const missing=Object.keys(angleNames).filter(a=>!info.views[a]);
      if(missing.length){const b=button('Genera le viste mancanti ('+missing.length+')',()=>views(missing),'accent');b.disabled=unavailable;fields.append(b);}
      const grid=element('div',null,'imageGrid');
      for(const [angle,label] of Object.entries(angleNames)){
        const item=element('div');item.append(element('h3',label));if(info.views[angle])item.append(picture(info.views[angle],label));
        const pick=element('label','Importa · '+label),input=element('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';pick.append(input);item.append(pick);
        input.onchange=async()=>{if(!input.files[0])return;fields.disabled=true;try{await importFile(input.files[0],{op:'import-view',source:info.winner,angle});await reload('Vista importata.');}catch(e){status.textContent=e.message;}finally{fields.disabled=false;}};
        const b=button((info.views[angle]?'Rigenera':'Genera')+' · '+label,()=>views([angle]));b.disabled=unavailable;item.append(b);grid.append(item);
      }
      fields.append(grid);onReady(missing.length===0);
    }
  }
  try{await reload();}catch(e){status.textContent=e.message;}
}
