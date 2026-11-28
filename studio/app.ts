import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = (id:string) => document.getElementById(id);
import {state,save,fresh,stages,link} from './store.js';
import {mannequin,replay,applyStroke,mirroredPart} from './sculpt.js';
import {finishPanel} from './finish.js';
let timer;
function toast(msg:string){ $('toast').textContent=msg; clearTimeout(timer); timer=setTimeout(()=>$('toast').textContent='',2800); }
async function persist(){await save(state);}
function button(label:string,fn,cls='light'){const b=document.createElement('button');b.className=cls;b.textContent=label;b.onclick=fn;return b;}
const queryStep=new URLSearchParams(location.search).get('step');
const step=Math.min(state.stage,queryStep===null?state.stage:Number(queryStep));
function active(step:number){ [...$('steps').children].forEach((el,i)=>el.classList.toggle('active',i===step)); }
function brief(){location.href=link(state.id,0);}
const host=$('viewer');
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(33,1,.05,150);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;host.append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,1.62,0);controls.enablePan=false;controls.minDistance=3.5;controls.maxDistance=12;controls.maxPolarAngle=Math.PI*.53;
const angles=[.43,0,Math.PI*.5,Math.PI], labels=['Tre quarti','Fronte','Profilo','Retro'];
let frameDistance=6.9;
function position(angle:number,cam=camera){cam.position.set(frameDistance*Math.sin(angle),2.78,frameDistance*Math.cos(angle));cam.lookAt(0,1.62,0);}
function view(i:number){position(angles[i]);controls.update();$('viewname').textContent=labels[i].toUpperCase();[...$('thumbnails').children].forEach((b,j)=>b.classList.toggle('active',i===j));}
view(0);
scene.add(new THREE.HemisphereLight(0xfff5e0,0x737b6a,1.85));
const sun=new THREE.DirectionalLight(0xfff1d6,2.65);sun.position.set(-4,7,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0003;scene.add(sun);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.17}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(18,42,0x909884,0x989e8c);grid.position.y=-.005;grid.material.transparent=true;grid.material.opacity=.22;scene.add(grid);
let model,selected=null,picking=false,wire=false,thumbnails=[];
const pin=new THREE.Mesh(new THREE.SphereGeometry(.047,12,8),new THREE.MeshBasicMaterial({color:0xff653e,depthTest:false}));pin.renderOrder=4;pin.visible=false;scene.add(pin);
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
  const sz=new THREE.Vector2();renderer.getSize(sz);const shown=pin.visible;const planeShown=plane.visible;plane.visible=false;pin.visible=false;
  thumbnails=angles.map(a=>snapshot(a));renderer.setClearColor(0,0);renderer.setSize(sz.x,sz.y,false);pin.visible=shown;plane.visible=planeShown;
  $('thumbnails').replaceChildren(...thumbnails.map((s,i)=>card(s,labels[i],()=>view(i),'thumb')));draw();
}

stages.forEach((name,i)=>{const b=button('',()=>{if(i!==step)location.href=link(state.id,i);else view(0);});b.disabled=i>state.stage;b.innerHTML='<em>0'+(i+1)+'</em>'+name;$('steps').append(b);});active(step);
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
  const verts=hit.object.geometry.attributes.position;
  const nearest=Math.min(...[hit.face.a,hit.face.b,hit.face.c].map(i=>hit.object.localToWorld(new THREE.Vector3().fromBufferAttribute(verts,i)).distanceTo(hit.point)));
  const normal=hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
  const local=hit.object.worldToLocal(hit.point.clone());selected={part:hit.object.name,point:local.toArray(),normal:normal.toArray(),radius:Math.max(.24,nearest*1.8)};pin.position.copy(hit.point);pin.visible=true;
  $('area').textContent='Area · '+hit.object.name;pickingMode(false);draw();$('note').focus();
});
$('saveNote').onclick=async()=>{
  if(!selected){pickingMode(true);return toast('Seleziona prima una superficie');}
  const message=$('note').value.trim();if(!message){$('note').focus();return toast('Descrivi la correzione');}
  state.notes.push({...selected,message,revision:state.revision});try{await persist();}catch(e){state.notes.pop();return toast(e.message);}$('note').value='';sync();$('log').open=true;toast('Annotazione salvata');
};
function sync(){
  $('title').textContent=state.name;$('profile').textContent=state.profile;$('revision').textContent='Bozza intera · versione '+state.revision;
  $('count').textContent=String(state.notes.length);
  $('notes').replaceChildren(...state.notes.map(n=>{const li=document.createElement('li');li.append(button(n.part,()=>{if(!model)return;const part=model.getObjectByName(n.part);if(!part)return;selected={...n};pin.position.copy(part.localToWorld(new THREE.Vector3(...n.point)));pin.visible=true;const target=controls.target.clone();let dir=pin.position.clone().sub(target);dir.y=0;if(dir.lengthSq()<.001)dir.set(0,0,1);dir.normalize().multiplyScalar(6.9);camera.position.copy(target).add(dir);camera.position.y=2.78;$('area').textContent='Area · '+n.part;draw();}));li.append(document.createTextNode(' '+n.message));return li;}));
}
const center=new THREE.Vector3();
const plane=new THREE.Mesh(new THREE.PlaneGeometry(4.1,4.1),new THREE.MeshBasicMaterial({color:0x418d92,transparent:true,opacity:.21,side:THREE.DoubleSide,depthWrite:false}));
const outline=new THREE.LineSegments(new THREE.EdgesGeometry(plane.geometry),new THREE.LineBasicMaterial({color:0x397f85}));
plane.add(outline);scene.add(plane);plane.visible=false;
function updatePlane(){
  plane.visible=step===3 && !!model && state.mirror!=='off';plane.position.copy(center);plane.rotation.set(0,0,0);
  if(state.mirror==='x')plane.rotation.y=Math.PI/2;if(state.mirror==='y')plane.rotation.x=Math.PI/2;
  for(const el of axes.children)el.setAttribute('aria-pressed',String(el.dataset.axis===state.mirror));draw();
}
const mirrorBox=document.createElement('section');mirrorBox.innerHTML='<h3>Mirror</h3><p class="muted">Rifletti il pennello rispetto al centro del modello.</p><div class="axes"></div><p class="muted" id="axisInfo"></p>';
const axes=mirrorBox.querySelector('.axes');
for(const [axis,label,info] of [['off','Off','Pennello singolo'],['x','X','Sinistra ↔ destra'],['y','Y','Basso ↔ alto'],['z','Z','Retro ↔ fronte']]){
  const b=button(label,async()=>{state.mirror=axis;updatePlane();$('axisInfo').textContent=info;try{await persist();}catch(e){toast(e.message);}});
  b.dataset.axis=axis;axes.append(b);
}
$('revision').after(mirrorBox);
const editRow=document.createElement('div');editRow.className='actions';mirrorBox.after(editRow);
let before=false;
async function sculpt(amount,whole=false){
  if(step!==3||state.stage!==3)return;
  if(!selected?.normal){pickingMode(true);return toast('Tocca la superficie da scolpire');}
  const mesh=model.getObjectByName(selected.part);
  let stroke;
  if(whole){
    const pair=state.mirror==='off'?mesh:mirroredPart(model,mesh,state.mirror,center);
    if(!pair)return toast('Nessuna parte corrispondente su questo asse. Puoi usare il pennello locale.');
    stroke={type:'width',parts:[...new Set([mesh.name,pair.name])]};
  }else{
    stroke={part:mesh.name,point:mesh.localToWorld(new THREE.Vector3(...selected.point)).toArray(),normal:selected.normal,radius:selected.radius,amount,axis:state.mirror,center:{x:center.x,y:center.y,z:center.z}};
  }
  state.strokes.push(stroke);state.revision++;
  try{await persist();}catch(e){state.strokes.pop();state.revision--;return toast(e.message);}
  applyStroke(model,stroke);pin.visible=false;refreshViews();sync();prior.disabled=false;toast('Ritocco salvato');
}
const plus=button('Rilievo +',()=>sculpt(.095)), minus=button('Incavo −',()=>sculpt(-.095));
const widen=button('Allarga parte +10%',()=>sculpt(0,true));
const prior=button('Prima / dopo',()=>{
  before=!before;replay(model,before?state.strokes.slice(0,-1):state.strokes);prior.textContent=before?'Torna al dopo':'Prima / dopo';
  plus.disabled=minus.disabled=widen.disabled=refButton.disabled=$('select').disabled=$('saveNote').disabled=before;pin.visible=false;draw();
});
prior.disabled=!state.strokes.length;editRow.append(plus,minus,widen,prior);
const refButton=button('Salva come riferimento',async()=>{
  const name=window.prompt('Nome del personaggio di riferimento',state.name+' · v'+state.revision)?.trim();if(!name)return;
  const ref=fresh({...state,name,notes:[],stage:3});ref.kind='reference';
  try{await save(ref);toast('Personaggio salvato nella libreria');}catch(e){toast(e.message);}
},'light wide');
$('title').after(refButton);
document.querySelector('aside > p.muted').textContent=state.base==='blockout'?'Bozza Blender dalle viste approvate':state.base==='demo'?'Base · Cartografo':'Base · Manichino';
if(state.conceptImage){const im=new Image();im.src=state.conceptImage;im.alt='Concept approvato';im.className='conceptPreview';document.querySelector('.views').append(im);}
if(state.technicalViews){
  const guides=document.createElement('div');guides.className='imageGrid';
  for(const [key,label] of [['front','Fronte'],['side','Profilo sinistro'],['back','Retro']]){
    const src=state.technicalViews[key];if(!src)continue;const figure=document.createElement('figure'),im=new Image(),caption=document.createElement('figcaption');
    im.src=src;im.alt=label;caption.textContent=label;figure.append(im,caption);guides.append(figure);
  }
  document.querySelector('.views').append(guides);
}

sync();pickingMode(false);
function loaded(sceneRoot){
  model=sceneRoot;model.traverse(m=>{if(m.isMesh){m.geometry=m.geometry.clone();m.userData.original=m.geometry.attributes.position.array.slice();m.material=m.material.clone();m.castShadow=true;m.receiveShadow=true;m.material.metalness=.05;m.material.roughness=.88;m.scale.x*=state.edits[m.name]??1;}});
  if(state.base==='demo')model.traverse(m=>{if(m.isMesh && /^(Mantella|Cappuccio)/.test(m.name))m.material.color.setHex([0xbf522e,0x527d73,0x837199][state.variant]);});
  scene.add(model);model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model);bounds.getCenter(center);center.x=0;center.z=0;
  if(state.base==='blockout'){
    const size=bounds.getSize(new THREE.Vector3()),radius=Math.hypot(size.x,size.z)/2;
    const aspect=Math.min(1.36,host.clientWidth/Math.max(1,host.clientHeight));
    frameDistance=Math.max(6.9,radius+Math.max(2,radius*1.1/(aspect*Math.tan(camera.fov*Math.PI/360))));
    controls.maxDistance=Math.max(12,frameDistance*2);
  }
  replay(model,state.strokes);
  if(step===3){
    model.traverse(m=>{if(m.isMesh)m.material=new THREE.MeshStandardMaterial({color:0xadafa8,roughness:1,metalness:0});});
    const locked=state.stage>3;
    const gate=button(locked?'Riapri modellazione':'Approva modello e passa alle UV',async()=>{
      if(before)return toast('Torna alla revisione attuale prima di approvarla');
      if(locked && !confirm('Riaprire la geometria? Le impostazioni restano salvate. Dovrai approvare nuovamente modello e UV.'))return;
      state.stage=locked?3:4;
      try{await persist();location.href=link(state.id,state.stage);}catch(e){toast(e.message);}
    },'accent wide');
    $('revision').before(gate);
    if(locked){mirrorBox.hidden=editRow.hidden=true;$('select').disabled=$('saveNote').disabled=true;}
  }else finishPanel(step,model,refreshViews,refButton);
  refreshViews();view(0);updatePlane();draw();$('status').textContent=['Geometria neutra','Verifica UV','Materiali PBR'][step-3];
}
if(state.base==='neutral')loaded(mannequin());
else new GLTFLoader().load(state.base==='blockout'?'/api/blockouts/'+encodeURIComponent(state.blockoutId):'/cartografo.glb',gltf=>loaded(gltf.scene),undefined,()=>{
$('status').textContent='Errore nel caricamento GLB';});
