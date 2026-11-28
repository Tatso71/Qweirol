import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = (id:string) => document.getElementById(id);
const key = 'qweirol.gui.v1';
const defaults = { name:'Il Cartografo', prompt:'Un viandante con cappuccio, mantella e custodia per le mappe.', usage:'Esplora a piedi e trasporta mappe nello zaino.', profile:'PS2', variant:0, revision:1, edits:{}, notes:[] };
let state = structuredClone(defaults);
try { Object.assign(state,JSON.parse(localStorage.getItem(key) || '{}')); } catch {}
let timer;
function toast(msg:string){ $('toast').textContent=msg; clearTimeout(timer); timer=setTimeout(()=>$('toast').textContent='',2800); }
function persist(){ try { localStorage.setItem(key,JSON.stringify(state)); } catch { toast('Archivio del browser non disponibile'); } }
function button(label:string,fn,cls='light'){const b=document.createElement('button');b.className=cls;b.textContent=label;b.onclick=fn;return b;}
const dlg = $('dialog') as HTMLDialogElement;
const names=['Brief','Concept','Reference','Modello 3D'];
function active(step:number){ [...$('steps').children].forEach((el,i)=>el.classList.toggle('active',i===step)); }
function openPanel(index:number,title:string,html:string){
  active(index);$('dialogbody').innerHTML='<small>PROGETTO DIMOSTRATIVO</small><h2></h2>'+html;
  $('dialogbody').querySelector('h2').textContent=title;if(!dlg.open)dlg.showModal();
}
dlg.onclose=()=>active(3);
function brief(){
  openPanel(0,'Brief del personaggio','<form id="briefForm"><label>Nome<input id="pname" maxlength="70" required></label><label>Prompt visivo<textarea id="prompt" rows="3"></textarea></label><label>Casi d’uso<textarea id="usage" rows="2"></textarea></label><label>Profilo visivo<select id="level"><option>PS1</option><option>PS2</option><option>PS3</option></select></label><p class="muted">Il brief viene salvato in questo browser. Il modello della demo resta disponibile per la revisione.</p><div class="actions"><button class="dark">Salva brief</button></div></form>');
  for(const [id,field] of [['pname','name'],['prompt','prompt'],['usage','usage'],['level','profile']]) $(id).value=state[field];
  $('briefForm').onsubmit=e=>{e.preventDefault();state.name=$('pname').value.trim() || defaults.name;state.prompt=$('prompt').value;state.usage=$('usage').value;state.profile=$('level').value;persist();sync();dlg.close();toast('Brief salvato');};
}
const host=$('viewer');
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(33,1,.05,150);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;host.append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,1.62,0);controls.enablePan=false;controls.minDistance=3.5;controls.maxDistance=12;controls.maxPolarAngle=Math.PI*.53;
const angles=[.43,0,Math.PI*.5,Math.PI], labels=['Tre quarti','Fronte','Profilo','Retro'];
function position(angle:number,cam=camera){cam.position.set(6.9*Math.sin(angle),2.78,6.9*Math.cos(angle));cam.lookAt(0,1.62,0);}
function view(i:number){position(angles[i]);controls.update();$('viewname').textContent=labels[i].toUpperCase();[...$('thumbnails').children].forEach((b,j)=>b.classList.toggle('active',i===j));}
view(0);
scene.add(new THREE.HemisphereLight(0xfff5e0,0x737b6a,1.85));
const sun=new THREE.DirectionalLight(0xfff1d6,2.65);sun.position.set(-4,7,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0003;scene.add(sun);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.17}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(18,42,0x909884,0x989e8c);grid.position.y=-.005;grid.material.transparent=true;grid.material.opacity=.22;scene.add(grid);
let model,selected=null,picking=false,wire=false,thumbnails=[],concepts=[],pendingVariant=0;
const pin=new THREE.Mesh(new THREE.SphereGeometry(.047,12,8),new THREE.MeshBasicMaterial({color:0xff653e,depthTest:false}));pin.renderOrder=4;pin.visible=false;scene.add(pin);
const colors=[0xbf522e,0x527d73,0x837199], variants=['Terra rossa','Salvia','Crepuscolo'];
function palette(i:number){model.traverse(m=>{if(m.isMesh && /^(Mantella|Cappuccio)/.test(m.name)) m.material.color.setHex(colors[i]);});}
function draw(){controls.update();renderer.render(scene,camera);}
new ResizeObserver(()=>{const {width,height}=host.getBoundingClientRect();renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();draw();}).observe(host);
controls.addEventListener('change',()=>renderer.render(scene,camera));
controls.addEventListener('start',()=>{$('viewname').textContent='PROSPETTIVA';[...$('thumbnails').children].forEach(el=>el.classList.remove('active'));});
function snapshot(angle:number){
  const cam=camera.clone();cam.aspect=1.36;cam.updateProjectionMatrix();position(angle,cam);
  renderer.setSize(216,159,false);renderer.setClearColor(0xe4e6da,1);renderer.render(scene,cam);
  return renderer.domElement.toDataURL('image/png');
}
function card(src,label,fn,cls){const b=button('',fn,cls);const im=new Image();im.alt='';im.src=src;b.append(im,document.createTextNode(label));return b;}
function refreshViews(){
  const sz=new THREE.Vector2();renderer.getSize(sz);const shown=pin.visible;pin.visible=false;
  concepts=variants.map((_,i)=>{palette(i);return snapshot(.43);});palette(state.variant);
  thumbnails=angles.map(a=>snapshot(a));renderer.setClearColor(0,0);renderer.setSize(sz.x,sz.y,false);pin.visible=shown;
  $('thumbnails').replaceChildren(...thumbnails.map((s,i)=>card(s,labels[i],()=>view(i),'thumb')));draw();
}
function gallery(){
  if(!model)return toast('Attendi il caricamento del modello');
  pendingVariant=state.variant;
  openPanel(1,'Galleria concept','<p class="muted">Tre studi cromatici dimostrativi dello stesso personaggio.</p><div class="cards" id="cards"></div><div class="actions" id="actions"></div>');
  const mark=()=>[...$('cards').children].forEach((el,i)=>el.classList.toggle('active',i===pendingVariant));
  concepts.forEach((s,i)=>$('cards').append(card(s,variants[i],()=>{pendingVariant=i;mark();},'card')));mark();
  $('actions').append(button('Usa questo concept',()=>{state.variant=pendingVariant;persist();refreshViews();references();},'accent'));
}
function references(){
  if(!model)return toast('Attendi il caricamento del modello');
  openPanel(2,'Viste di riferimento','<p class="muted">Tavole dimostrative ricavate dal modello. Scegli una vista per ispezionarla nello studio.</p><div class="cards" id="cards"></div>');
  [1,2,3].forEach(i=>$('cards').append(card(thumbnails[i],labels[i],()=>{dlg.close();view(i);},'card')));
}
names.forEach((name,i)=>{const b=button('',[brief,gallery,references,()=>{active(3);view(0);draw();}][i]);b.innerHTML='<em>0'+(i+1)+'</em>'+name;$('steps').append(b);});active(3);
$('brief').onclick=brief;$('reset').onclick=()=>{view(0);draw();};
$('wire').onclick=()=>{if(!model)return;wire=!wire;model.traverse(m=>{if(m.isMesh)m.material.wireframe=wire;});$('wire').setAttribute('aria-pressed',String(wire));draw();};
function pickingMode(value:boolean){picking=value;$('select').classList.toggle('active',value);$('select').setAttribute('aria-pressed',String(value));renderer.domElement.style.cursor=value?'crosshair':'grab';$('hint').textContent=value?'Tocca la superficie da correggere':'Trascina per ruotare · Rotella per zoom';}
$('select').onclick=()=>{if(model)pickingMode(!picking);};
let start=[0,0];
renderer.domElement.addEventListener('pointerdown',e=>start=[e.clientX,e.clientY]);
renderer.domElement.addEventListener('pointerup',e=>{
  if(!model||!picking||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
  const r=renderer.domElement.getBoundingClientRect();const cast=new THREE.Raycaster();
  cast.setFromCamera(new THREE.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
  const hit=cast.intersectObject(model,true)[0];if(!hit){toast('Seleziona un punto sul personaggio');return;}
  const local=hit.object.worldToLocal(hit.point.clone());selected={part:hit.object.name,point:local.toArray()};pin.position.copy(hit.point);pin.visible=true;
  $('area').textContent='Area · '+hit.object.name;pickingMode(false);draw();$('note').focus();
});
$('saveNote').onclick=()=>{
  if(!selected){pickingMode(true);return toast('Seleziona prima una superficie');}
  const message=$('note').value.trim();if(!message){$('note').focus();return toast('Descrivi la correzione');}
  state.notes.push({...selected,message,revision:state.revision});persist();$('note').value='';sync();$('log').open=true;toast('Annotazione salvata');
};
function sync(){
  $('title').textContent=state.name;$('profile').textContent=state.profile;$('revision').textContent='Bozza intera · versione '+state.revision;
  $('count').textContent=String(state.notes.length);
  $('notes').replaceChildren(...state.notes.map(n=>{const li=document.createElement('li');li.append(button(n.part,()=>{if(!model)return;const part=model.getObjectByName(n.part);if(!part)return;selected={part:n.part,point:n.point};pin.position.copy(part.localToWorld(new THREE.Vector3(...n.point)));pin.visible=true;const target=controls.target.clone();let dir=pin.position.clone().sub(target);dir.y=0;if(dir.lengthSq()<.001)dir.set(0,0,1);dir.normalize().multiplyScalar(6.9);camera.position.copy(target).add(dir);camera.position.y=2.78;$('area').textContent='Area · '+n.part;draw();}));li.append(document.createTextNode(' '+n.message));return li;}));
}
const editRow=document.createElement('div');editRow.className='actions';
const adjust=button('Allarga parte +10%',()=>{
  if(!selected || !model){pickingMode(true);return toast('Seleziona la parte da allargare');}
  const mesh=model.getObjectByName(selected.part);if(!mesh)return;
  const old=state.edits[selected.part] ?? 1;
  state.previous={part:selected.part,scale:old};
  state.edits[selected.part]=old*1.1;state.revision++;mesh.scale.x=mesh.userData.baseX*state.edits[selected.part];
  pin.position.copy(mesh.localToWorld(new THREE.Vector3(...selected.point)));persist();refreshViews();sync();prior.disabled=false;
  toast('Nuova revisione salvata');
});
const prior=button('Prima / dopo',()=>{
  if(!model||!state.previous)return;
  const {part,scale}=state.previous;const mesh=model.getObjectByName(part);if(!mesh)return;
  const before=prior.getAttribute('aria-pressed')!=='true';
  mesh.scale.x=mesh.userData.baseX*(before?scale:state.edits[part]);prior.setAttribute('aria-pressed',String(before));
  prior.textContent=before?'Torna al dopo':'Prima / dopo';adjust.disabled=before;
  $('select').disabled=before;$('saveNote').disabled=before;pin.visible=false;draw();
});
prior.disabled=!state.previous;
editRow.append(adjust,prior);$('revision').after(editRow);
sync();pickingMode(false);
new GLTFLoader().load('/cartografo.glb',gltf=>{
  model=gltf.scene;model.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.castShadow=true;m.receiveShadow=true;m.material.metalness=.05;m.material.roughness=.88;m.userData.baseX=m.scale.x;m.scale.x*=state.edits[m.name]??1;}});
  scene.add(model);refreshViews();view(0);draw();$('status').textContent='Mesh Blender · GLB';
},undefined,()=>{$('status').textContent='Errore nel caricamento GLB';});
