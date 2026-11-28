import * as T from 'three';

export function mannequin(){
  const body=new T.Group();
  function volume(name,x,y,z,sx,sy,sz){
    const mesh=new T.Mesh(new T.SphereGeometry(1,24,18),new T.MeshStandardMaterial({color:0xbcae90,roughness:.9}));
    mesh.name=name;mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);body.add(mesh);
  }
  volume('Testa',0,2.87,0,.31,.4,.3);volume('Busto',0,2,0,.48,.62,.3);volume('Bacino',0,1.45,0,.38,.33,.26);
  for(const s of [-1,1]){
    const side=s<0?'D':'S';volume('Braccio_'+side,s*.55,2.1,0,.16,.34,.16);volume('Avambraccio_'+side,s*.64,1.57,.02,.13,.30,.14);
    volume('Mano_'+side,s*.66,1.25,.02,.13,.16,.12);volume('Coscia_'+side,s*.23,1.02,0,.21,.44,.22);
    volume('Gamba_'+side,s*.25,.49,0,.15,.36,.16);volume('Piede_'+side,s*.25,.14,.09,.17,.13,.26);
  }
  return body;
}

// Coordinates and distances use the fixed studio frame, including non-uniform object scales.
export function applyStroke(model,stroke){
  if(stroke.type==='width'){
    for(const name of stroke.parts){
      const mesh=model.getObjectByName(name);
      if(!mesh?.isMesh)continue;
      const geometry=mesh.geometry;
      geometry.computeBoundingBox();
      const center=geometry.boundingBox.getCenter(new T.Vector3()).x;
      const p=geometry.attributes.position;
      for(let i=0;i<p.count;i++)p.setX(i,center+(p.getX(i)-center)*1.1);
      p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    }
    return;
  }
  const origin=new T.Vector3(...stroke.point), normal=new T.Vector3(...stroke.normal);
  const reflected=origin.clone(), otherNormal=normal.clone();
  const axis=stroke.axis;
  if(axis!=='off'){reflected[axis]=2*stroke.center[axis]-origin[axis];otherNormal[axis]*=-1;}
  const world=new T.Vector3(),delta=new T.Vector3(),tmp=new T.Vector3();
  const weight=d=>Math.max(0,1-d/(stroke.radius*stroke.radius))**2;
  model.updateMatrixWorld(true);
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const positions=mesh.geometry.attributes.position, inverse=mesh.matrixWorld.clone().invert();
    let dirty=false;
    for(let i=0;i<positions.count;i++){
      world.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      const a=mesh.name===stroke.part?weight(world.distanceToSquared(origin)):0;
      const b=axis==='off'?0:weight(world.distanceToSquared(reflected));
      if(!(a||b))continue;
      // Blend overlapping footprints at the plane, keeping points on the seam symmetric.
      delta.copy(normal).multiplyScalar(a).add(tmp.copy(otherNormal).multiplyScalar(b)).multiplyScalar(stroke.amount*Math.max(a,b)/(a+b));
      world.add(delta).applyMatrix4(inverse);positions.setXYZ(i,world.x,world.y,world.z);dirty=true;
    }
    if(dirty){positions.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();}
  });
}

export function mirroredPart(model,mesh,axis,center){
  const point=m=>m.getWorldPosition(new T.Vector3());
  const target=point(mesh);target[axis]=2*center[axis]-target[axis];
  const family=name=>name.replace(/(?:[._]?\d+|_[DS])$/,'');
  let best=null, distance=.045;
  model.traverse(m=>{
    if(!m.isMesh || family(m.name)!==family(mesh.name))return;
    const d=point(m).distanceTo(target);
    if(d<distance){distance=d;best=m;}
  });
  return best;
}

export function replay(model,strokes){
  model.traverse(m=>{if(m.isMesh){const p=m.geometry.attributes.position;p.array.set(m.userData.original);p.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingBox();m.geometry.computeBoundingSphere();}});
  strokes.forEach(s=>applyStroke(model,s));
}
