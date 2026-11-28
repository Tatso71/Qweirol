import * as T from 'three';
import {state,action,element,save,link} from './store.js';

function checker(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){g.fillStyle=(i+j)%2?'#657978':'#dce4cf';g.fillRect(i*32,j*32,32,32);}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.flipY=false;return t;
}

// Fallback for meshes without authored UVs: project each triangle into its own atlas cell.
function ensureUV(mesh){
  if(mesh.geometry.attributes.uv)return;
  const geom=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry;
  const pos=geom.attributes.position,uv=new Float32Array(pos.count*2),cols=Math.ceil(Math.sqrt(pos.count/3));
  for(let i=0;i<pos.count;i+=3){
    const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,i+j));
    const u=p[1].clone().sub(p[0]).normalize(),edge=p[2].clone().sub(p[0]);
    const n=u.clone().cross(edge).normalize(),v=n.clone().cross(u);
    const xy=[[0,0],[p[0].distanceTo(p[1]),0],[edge.dot(u),edge.dot(v)]];
    const min=Math.min(...xy.map(a=>a[0])),w=Math.max(...xy.map(a=>a[0]))-min;
    const scale=.9/Math.max(w,xy[2][1],1e-8),tri=i/3;
    xy.forEach(([x,y],j)=>uv.set([((tri%cols)+.05+(x-min)*scale)/cols,(Math.floor(tri/cols)+.05+y*scale)/cols],(i+j)*2));
  }
  geom.setAttribute('uv',new T.BufferAttribute(uv,2));mesh.geometry=geom;
}

function field(parent,title,input){const label=element('label',title);label.append(input);parent.append(label);return input;}
export function finishPanel(step,model,redraw,refButton){
  const aside=document.querySelector('aside');
  aside.replaceChildren(element('small','REVISIONE '+state.revision),element('h2',step===4?'Mappatura UV':'Texture e shader'));
  const meshes=[];model.traverse(m=>{if(m.isMesh){ensureUV(m);meshes.push(m);}});
  const select=field(aside,'Parte',element('select'));meshes.forEach(m=>select.add(new Option(m.name,m.name)));
  const mesh=()=>meshes[select.selectedIndex];
  const uvScale=()=>state.uvScale?.[mesh().name]??1;
  function scaling(m){
    const uv=m.geometry.attributes.uv;
    m.userData.baseUV??=uv.array.slice();
    const scale=state.uvScale?.[m.name]??1;
    for(let i=0;i<uv.count;i++)uv.setXY(i,m.userData.baseUV[i*2]*scale,m.userData.baseUV[i*2+1]*scale);
    uv.needsUpdate=true;
  }
  meshes.forEach(scaling);
  const next=async n=>{state.stage=n;await save();location.href=link(state.id,n);};
  if(step===4){
    const texture=checker();meshes.forEach(m=>m.material=new T.MeshStandardMaterial({map:texture,roughness:1}));
    const canvas=element('canvas');canvas.width=canvas.height=200;canvas.style.cssText='width:100%;height:auto;max-height:200px;object-fit:contain';canvas.setAttribute('aria-label','Layout UV della parte selezionata');aside.append(canvas);
    function layout(){
      const ctx=canvas.getContext('2d'),geom=mesh().geometry,uv=geom.attributes.uv;
      ctx.fillStyle='#e6e9de';ctx.fillRect(0,0,200,200);ctx.strokeStyle='#42615a';ctx.lineWidth=.6;ctx.beginPath();
      const count=geom.index?.count??uv.count;
      for(let i=0;i<count;i+=3){for(let j=0;j<3;j++){const k=geom.index?.getX(i+j)??i+j;ctx[j?'lineTo':'moveTo'](uv.getX(k)*200,200-uv.getY(k)*200);}ctx.closePath();}ctx.stroke();
    }
    const scale=field(aside,'Scala UV',element('select'));[.5,1,2,4].forEach(v=>scale.add(new Option(String(v)+'×',String(v))));
    select.onchange=()=>{scale.value=String(uvScale());layout();};select.onchange();
    scale.disabled=state.stage>4;
    scale.onchange=async()=>{(state.uvScale??={})[mesh().name]=Number(scale.value);scaling(mesh());layout();redraw();try{await save();}catch(e){alert(e.message);}};
    if(state.stage>4)aside.append(action('Riapri mappatura',()=>next(4)));
    aside.append(action(state.stage===4?'Approva UV e passa alle texture':'Apri texture e shader',()=>next(5),'accent wide'));
  }else{
    state.finish??={};
    const color=field(aside,'Colore base',element('input'));color.type='color';
    const slider=name=>{const s=field(aside,name,element('input'));s.type='range';s.min='0';s.max='1';s.step='.01';return s;};
    const rough=slider('Rugosità'),metal=slider('Metallicità');
    const file=field(aside,'Texture colore',element('input'));file.type='file';file.accept='image/png,image/jpeg,image/webp';
    async function apply(m){
      const settings=state.finish[m.name];if(!settings)return;
      if(settings.color)m.material.color.set(settings.color);
      m.material.roughness=settings.rough??m.material.roughness;m.material.metalness=settings.metal??m.material.metalness;
      if(settings.image && m.userData.textureSource!==settings.image){
        const src=settings.image;const t=await new T.TextureLoader().loadAsync(src);if(settings.image!==src){t.dispose();return;}
        t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;m.material.map=t;m.userData.textureSource=src;m.material.needsUpdate=true;
      }
    }
    Promise.all(meshes.map(apply)).then(redraw).catch(e=>alert(e.message));
    select.onchange=()=>{const m=mesh();color.value='#'+m.material.color.getHexString();rough.value=m.material.roughness;metal.value=m.material.metalness;};select.onchange();
    for(const input of [color,rough,metal])input.oninput=()=>{const m=mesh();m.material.color.set(color.value);m.material.roughness=Number(rough.value);m.material.metalness=Number(metal.value);redraw();};
    for(const input of [color,rough,metal])input.onchange=async()=>{Object.assign(state.finish[mesh().name]??={},{color:color.value,rough:Number(rough.value),metal:Number(metal.value)});try{await save();}catch(e){alert(e.message);}};
    file.onchange=async()=>{const f=file.files[0],m=mesh();if(!f)return;try{
      const img=await createImageBitmap(f);const c=document.createElement('canvas'),ratio=Math.min(1,768/Math.max(img.width,img.height));c.width=img.width*ratio;c.height=img.height*ratio;c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();
      (state.finish[m.name]??={}).image=c.toDataURL('image/webp',.78);await save();await apply(m);redraw();
    }catch(e){alert(e.message);}};
    aside.append(refButton);
  }
}
