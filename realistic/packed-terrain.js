import * as T from 'three';
export function unpackTerrain(bytes,materials,{omitMaterials=[]}={}){
 const view=new DataView(bytes.buffer,bytes.byteOffset),n=view.getUint32(0,true),header=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+n)));
 if(!header.chunks)return null;
 const vertices=new Float32Array(bytes.buffer,bytes.byteOffset+4+n,header.vertexCount*6),buffer=new T.InterleavedBuffer(vertices,6),position=new T.InterleavedBufferAttribute(buffer,3,0),normal=new T.InterleavedBufferAttribute(buffer,3,3),indices=new Uint32Array(bytes.buffer,bytes.byteOffset+4+n+vertices.byteLength,header.indexCount),root=new T.Group();root.name='Prebuilt spatial terrain';
 const omitted=new Set(omitMaterials);
 for(const c of header.chunks){if(!c.groups.some(([m])=>!omitted.has(m)))continue;const g=new T.BufferGeometry();g.setAttribute('position',position);g.setAttribute('normal',normal);g.setIndex(new T.BufferAttribute(indices.subarray(c.start,c.start+c.count),1));for(const [m,start,count]of c.groups)if(!omitted.has(m))g.addGroup(start,count,m);g.boundingBox=new T.Box3(new T.Vector3(...c.min),new T.Vector3(...c.max));g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());const mesh=new T.Mesh(g,materials);mesh.receiveShadow=true;root.add(mesh);}
 return root;
}
