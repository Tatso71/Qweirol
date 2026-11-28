import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {applyStroke,mirroredPart,mannequin,replay} from '../studio/sculpt.js';

for(const axis of ['x','y','z'])test('Il pennello riflette la deformazione in '+axis,()=>{
  const scene=new T.Group(),origin=new T.Vector3(.4,.8,.3),center=new T.Vector3(0,1,0);
  const direction=new T.Vector3(.2,.7,.4).normalize();
  const reflected=origin.clone();reflected[axis]=2*center[axis]-origin[axis];
  const mesh=new T.Mesh(new T.BufferGeometry());
  mesh.name='Prova';mesh.geometry.setAttribute('position',new T.Float32BufferAttribute([...origin,...reflected,3,3,3],3));
  mesh.userData.original=mesh.geometry.attributes.position.array.slice();scene.add(mesh);
  const stroke={point:origin.toArray(),part:mesh.name,center,normal:direction.toArray(),axis,radius:.12,amount:.06};
  applyStroke(scene,stroke);
  const p=mesh.geometry.attributes.position,first=new T.Vector3().fromBufferAttribute(p,0),second=new T.Vector3().fromBufferAttribute(p,1);
  assert.ok(first.distanceTo(origin.clone().addScaledVector(direction,.06))<1e-6);
  first[axis]=2*center[axis]-first[axis];assert.ok(second.distanceTo(first)<1e-6);
  assert.equal(p.getX(2),3);replay(scene,[]);assert.deepEqual(p.array,mesh.userData.original);
});

test('Abbina i due arti e gestisce l’assenza di un gemello',()=>{
  const scene=mannequin(),arm=scene.getObjectByName('Braccio_D'),center=new T.Vector3(0,1.65,0);
  assert.equal(mirroredPart(scene,arm,'x',center)?.name,'Braccio_S');
  assert.equal(mirroredPart(scene,arm,'y',center),null);
  assert.equal(mirroredPart(scene,scene.getObjectByName('Busto'),'x',center)?.name,'Busto');
});
