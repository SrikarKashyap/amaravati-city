import * as T from 'three';
import {GLTFLoader} from 'three/addons/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';
// Real botanical meshes close to the walker; photographic cutouts carry the distant woodland.
export async function installBotanical(landscape,materials){
 const [asset,impostor,topMap]=await Promise.all([new GLTFLoader().loadAsync('./realistic-assets/tree-broadleaf.glb'),new T.TextureLoader().loadAsync('./realistic-assets/tree-broadleaf-impostor.webp?v=dense2'),new T.TextureLoader().loadAsync('./realistic-assets/tree-broadleaf-top.webp')]);
 asset.scene.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(asset.scene),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3()),height=size.y;
 const parts=[];asset.scene.traverse(o=>{if(o.isMesh){const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.translate(-center.x,-bounds.min.y,-center.z);const mat=o.material.clone();if(mat.map){mat.map.anisotropy=4;mat.map.needsUpdate=true;}mat.side=T.DoubleSide;mat.alphaTest=mat.alphaTest>.01?Math.max(.35,mat.alphaTest):0;mat.transparent=false;mat.roughness=Math.max(.55,mat.roughness);parts.push({geometry:g,material:mat});}});
 // Preserve a dense natural canopy after reducing the source's million-triangle foliage.
 // Small photographic leaf clusters follow actual branch-tip positions, not a sphere silhouette.
 const foliage=parts.find(p=>/leav/i.test(p.material.name))||parts[parts.length-1],leafPositions=foliage.geometry.getAttribute('position'),canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');let seed=74;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<120;i++){const a=random()*Math.PI*2,r=Math.sqrt(random())*216,x=256+Math.cos(a)*r,y=256+Math.sin(a)*r;ctx.save();ctx.translate(x,y);ctx.rotate(random()*Math.PI*2);ctx.drawImage(materials.leaf.map.image,-17,-32,34,64);ctx.restore();}
 const clusterMap=new T.CanvasTexture(canvas);clusterMap.colorSpace=T.SRGBColorSpace;clusterMap.anisotropy=4;const clusterMaterial=new T.MeshStandardMaterial({map:clusterMap,color:0xe3e9d0,alphaTest:.42,side:T.DoubleSide,roughness:.85,alphaToCoverage:true});const clusters=[];
 for(let i=0;i<480;i++){const index=Math.floor(random()*leafPositions.count),x=leafPositions.getX(index),y=leafPositions.getY(index),z=leafPositions.getZ(index);if(y<height*.34)continue;const g=new T.PlaneGeometry(1.9,1.9);g.rotateX(random()*Math.PI);g.rotateY(random()*Math.PI*2);g.rotateZ(random()*Math.PI*2);g.translate(x,y,z);clusters.push(g)}parts.push({geometry:mergeGeometries(clusters),material:clusterMaterial});clusters.forEach(g=>g.dispose());
 impostor.colorSpace=T.SRGBColorSpace;impostor.anisotropy=4;impostor.generateMipmaps=true;const farMat=new T.MeshStandardMaterial({map:impostor,color:0xf5f7e8,alphaTest:.48,side:T.DoubleSide,roughness:.95,alphaToCoverage:true});
 const width=height*impostor.image.width/impostor.image.height,cardHeight=height,positions=[],normals=[],uv=[];
 for(const a of[0,Math.PI/2]){const c=Math.cos(a),s=Math.sin(a);for(const[x,y,u,v]of[[-width/2,0,0,0],[width/2,0,1,0],[-width/2,cardHeight,0,1],[width/2,0,1,0],[width/2,cardHeight,1,1],[-width/2,cardHeight,0,1]]){positions.push(x*c,y,x*s);normals.push(-s,0,c);uv.push(u,v);}}
 const cards=new T.BufferGeometry();cards.setAttribute('position',new T.Float32BufferAttribute(positions,3));cards.setAttribute('normal',new T.Float32BufferAttribute(normals,3));cards.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const root=new T.Group();root.name='Botanical trees with distance detail';landscape.root.add(root);const dummy=new T.Object3D(),bins=new Map();
 for(const p of landscape.treePoints){const key=Math.floor(p.x/220)+':'+Math.floor(p.z/220);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(p)}
 // Aerial crowns use a full-foliage top render, draped over a shallow crown surface.
 topMap.colorSpace=T.SRGBColorSpace;topMap.anisotropy=4;
 const topMat=new T.MeshStandardMaterial({map:topMap,color:0xffffff,alphaTest:.30,side:T.DoubleSide,roughness:1,alphaToCoverage:true});
 const crown=new T.PlaneGeometry(11.98,11.98,4,4);crown.rotateX(-Math.PI/2);const cp=crown.getAttribute('position');for(let i=0;i<cp.count;i++){const x=cp.getX(i),z=cp.getZ(i),r=Math.hypot(x,z)/8.47;cp.setY(i,11.5+3.3*Math.sqrt(Math.max(0,1-r*r)));}crown.computeVertexNormals();
 const flowerMaterial=base=>{const mat=base.clone();mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float blossomLum=dot(sampledDiffuseColor.rgb,vec3(.22,.63,.15));
 diffuseColor.rgb=mix(vec3(.24,.045,.085),vec3(.95,.48,.62),clamp(blossomLum*2.,0.,1.))*diffuseColor.a;
 `);};mat.customProgramCacheKey=()=> 'flowering-crown-v1';return mat;};
 const flowerCard=flowerMaterial(farMat),flowerTop=flowerMaterial(topMat);
 const shadowGeometry=new T.PlaneGeometry(13,13);shadowGeometry.rotateX(-Math.PI/2);shadowGeometry.translate(0,.09,0);
 const shadowMaterial=new T.MeshBasicMaterial({map:topMap,color:0x15200b,transparent:true,opacity:.28,depthWrite:false,alphaTest:.04});
 const far=[];for(const original of bins.values())for(const flowering of[false,true]){const points=original.filter(p=>!!p.flowering===flowering);if(!points.length)continue;const mesh=new T.InstancedMesh(cards,flowering?flowerCard:farMat,points.length),top=new T.InstancedMesh(crown,flowering?flowerTop:topMat,points.length),shadow=new T.InstancedMesh(shadowGeometry,shadowMaterial,points.length);for(const o of[mesh,top,shadow]){o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.castShadow=false;o.receiveShadow=false;root.add(o);}far.push({mesh,top,shadow,points,x:points[0].x,z:points[0].z});}
 const retired=new Set();for(const t of landscape.treeGroups){landscape.root.remove(t.group);t.group.traverse(o=>{if(o.geometry)retired.add(o.geometry);if(o.isInstancedMesh)o.dispose();});}for(const g of retired)g.dispose();landscape.treeGroups.length=0;
 const capacity=100,near=parts.map(p=>{const mesh=new T.InstancedMesh(p.geometry,p.material,capacity);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;root.add(mesh);return mesh});
 let lastX=Infinity,lastZ=Infinity,lastQuality='',lastTime=0;
 function matrix(p){dummy.position.set(p.x,p.y,p.z);const scale=p.scale*10/height;dummy.scale.set(scale*(p.crownScale||1),scale,scale*(p.crownScale||1));dummy.rotation.set(0,p.angle,0);dummy.updateMatrix();return dummy.matrix;}
 function update(camera,now,quality){for(const t of landscape.treeGroups)t.group.visible=false;
  const range=quality==='high'?220:quality==='low'?75:150,max=quality==='high'?100:quality==='low'?14:60;
  for(const t of far){const visible=Math.hypot(camera.position.x-t.x,camera.position.z-t.z)<(quality==='low'?4000:11000);t.mesh.visible=t.shadow.visible=visible;t.top.visible=visible&&camera.position.y>t.points[0].y+40;}
  if(Math.hypot(lastX-camera.position.x,lastZ-camera.position.z)<5&&lastQuality===quality)return;lastX=camera.position.x;lastZ=camera.position.z;lastQuality=quality;lastTime=now;
  const close=landscape.treePoints.map(p=>({p,d:Math.hypot(camera.position.x-p.x,camera.position.z-p.z)})).filter(p=>p.d<range&&camera.position.y-p.p.y<70).sort((a,b)=>a.d-b.d).slice(0,max),ids=new Set(close.map(p=>p.p));
  for(let i=0;i<close.length;i++)for(const mesh of near)mesh.setMatrixAt(i,matrix(close[i].p));for(const mesh of near){mesh.count=close.length;mesh.instanceMatrix.needsUpdate=true;}
  for(const t of far){if(!t.mesh.visible)continue;const excluded=t.points.filter(p=>ids.has(p));if(t.excluded&&excluded.length===t.excluded.length&&excluded.every((p,i)=>p===t.excluded[i]))continue;t.excluded=excluded;let n=0;for(const p of t.points)if(!ids.has(p)){const mat=matrix(p);t.mesh.setMatrixAt(n,mat);t.top.setMatrixAt(n,mat);t.shadow.setMatrixAt(n,mat);if(!p.flowering){const c=new T.Color().setHSL(.22+(Math.sin(p.x)*.5+.5)*.045,.16,.69+(Math.cos(p.z)*.5+.5)*.23);t.mesh.setColorAt(n,c);t.top.setColorAt(n,c);}n++;}for(const o of[t.mesh,t.top,t.shadow]){o.count=n;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;o.computeBoundingSphere();}}
  landscape.heroCount=close.length;return true;
 }
 const trunkBins=new Map();for(const p of landscape.treePoints){const k=Math.floor(p.x/20)+':'+Math.floor(p.z/20);if(!trunkBins.has(k))trunkBins.set(k,[]);trunkBins.get(k).push(p)}
 function blocked(x,z){const ix=Math.floor(x/20),iz=Math.floor(z/20);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of trunkBins.get((ix+i)+':'+(iz+j))||[])if(Math.hypot(x-p.x,z-p.z)<p.scale*.35+.3)return true;return false;}
 return{root,update,blocked,sourceHeight:height,meshParts:parts.length};
}
