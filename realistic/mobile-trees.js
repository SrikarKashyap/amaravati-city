import * as T from 'three';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';
// Phone foliage uses already-rendered crowns, avoiding GLB decode and full-resolution leaf textures.
export async function installMobileTrees(landscape){
 const [side,top]=await Promise.all(['tree-broadleaf-impostor.webp','tree-broadleaf-top.webp'].map(n=>new T.TextureLoader().loadAsync('./realistic-assets/mobile/'+n)));
 for(const map of[side,top]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=1;}
 const old=new Set();for(const t of landscape.treeGroups){landscape.root.remove(t.group);t.group.traverse(o=>{if(o.geometry)old.add(o.geometry);if(o.isInstancedMesh)o.dispose();});}for(const g of old)g.dispose();landscape.treeGroups.length=0;
 const root=new T.Group();landscape.root.add(root);const cards=[];for(const a of[0,Math.PI/2]){const g=new T.PlaneGeometry(10.9,16);g.translate(0,8,0);g.rotateY(a);cards.push(g);}const crown=new T.PlaneGeometry(12,12);crown.rotateX(-Math.PI/2);crown.translate(0,13,0);
 const geometry=mergeGeometries(cards),dummy=new T.Object3D(),batches=new Map(),trees=[],trunks=new Map();
 for(const p of landscape.treePoints){const key=Math.floor(p.x/900)+':'+Math.floor(p.z/900)+':'+!!p.flowering;if(!batches.has(key))batches.set(key,[]);batches.get(key).push(p);const k=Math.floor(p.x/20)+':'+Math.floor(p.z/20);if(!trunks.has(k))trunks.set(k,[]);trunks.get(k).push(p);}
 for(const points of batches.values()){const color=points[0].flowering?0xe6a1b3:0xe5eadb;const sideMat=new T.MeshBasicMaterial({map:side,color,alphaTest:.4,side:T.DoubleSide}),topMat=new T.MeshBasicMaterial({map:top,color,alphaTest:.35,side:T.DoubleSide});const mesh=new T.InstancedMesh(geometry,sideMat,points.length),tops=new T.InstancedMesh(crown,topMat,points.length);for(let i=0;i<points.length;i++){const p=points[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar(p.scale*10/16);dummy.rotation.set(0,p.angle,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);tops.setMatrixAt(i,dummy.matrix);}for(const o of[mesh,tops]){o.computeBoundingSphere();root.add(o);}trees.push({mesh,tops,x:points[0].x,y:points[0].y,z:points[0].z});}
 return {root,update(camera){for(const t of trees){const visible=Math.hypot(camera.position.x-t.x,camera.position.z-t.z)<6500;t.mesh.visible=visible;t.tops.visible=visible&&camera.position.y>t.y+40;}},blocked(x,z){for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of trunks.get((Math.floor(x/20)+i)+':'+(Math.floor(z/20)+j))||[])if(Math.hypot(x-p.x,z-p.z)<p.scale*.35+.3)return true;return false;}};
}
