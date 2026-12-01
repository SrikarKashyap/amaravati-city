import * as T from 'three';
// Share one vertex buffer; give each geographic chunk its own cullable bounds.
export function chunkTerrain(geometry,materials,size=750){
 const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),bins=new Map(),point=new T.Vector3();
 for(const group of geometry.groups){for(let i=group.start,end=i+group.count;i<end;i+=3){
  const x=(position.getX(i)+position.getX(i+1)+position.getX(i+2))/3,z=(position.getZ(i)+position.getZ(i+1)+position.getZ(i+2))/3,key=`${Math.floor(x/size)}_${Math.floor(z/size)}`;
  let bin=bins.get(key);if(!bin){bin={groups:new Map(),bounds:new T.Box3()};bins.set(key,bin)}
  let indices=bin.groups.get(group.materialIndex);if(!indices){indices=[];bin.groups.set(group.materialIndex,indices)}indices.push(i,i+1,i+2);
  for(let j=i;j<i+3;j++)bin.bounds.expandByPoint(point.set(position.getX(j),position.getY(j),position.getZ(j)));
 }}
 const root=new T.Group();root.name='Spatially culled terrain';
 for(const[key,bin]of bins){const g=new T.BufferGeometry();g.setAttribute('position',position);g.setAttribute('normal',normal);const indices=[];for(const[m,ids]of bin.groups){g.addGroup(indices.length,ids.length,m);for(const i of ids)indices.push(i)}g.setIndex(indices);g.boundingBox=bin.bounds;g.boundingSphere=bin.bounds.getBoundingSphere(new T.Sphere());const mesh=new T.Mesh(g,materials);mesh.name='Terrain '+key;root.add(mesh)}
 return root;
}
