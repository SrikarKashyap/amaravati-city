const BUNDLE_ROOT=['localhost','127.0.0.1'].includes(location.hostname)?'/vijayawada-expanded/3d/bundles/':'https://tiles.isometricindia.com/amaravati-vijayawada-guntur/20261122-162016/3d/bundles/';
import * as T from 'three';
import {buildingColour,colourBuildingGeometry,paintFacadeMaterial,neutralDistantRoofs} from './building-colours.js?v=8e9e6d6ab2';
import {contextMaterials,addContext} from './context.js?v=riverbed-20250213-v1';
export class CityStream {
 constructor(scene,materials,manifest){this.scene=scene;this.materials=materials;materials.slice(0,8).forEach(paintFacadeMaterial);this.contextMaterials=contextMaterials();this.lowMaterial=new T.MeshStandardMaterial({color:'#ffffff',roughness:.95});neutralDistantRoofs(this.lowMaterial);this.manifest=manifest;this.bundleRoot=manifest.bundleRoot||BUNDLE_ROOT;this.size=manifest.tileSize;this.loaded=new Map();this.active=new Map();this.wanted=new Map();this.busy=0;this.generation=0;this.failures=new Map();this.last='';this.disposed=0;}
 key(x,z){return `${Math.floor(x/this.size)}_${Math.floor(z/this.size)}`}
 styleFor(key){return this.buildingPilot?.keys.has(key)&&this.buildingStyle==='variants'?'variants':'original'}
 setBuildingStyle(style){this.buildingStyle=style;for(const [key,c] of this.active)if(this.buildingPilot?.keys.has(key))c.abort();this.failures.clear();this.generation++;this.pump()}
 update(x,z){this.focus=[x,z];for(const v of this.loaded.values())v.pilot?.update(x,z);let tx=Math.floor(x/this.size),tz=Math.floor(z/this.size),candidates=[];
 for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){let key=`${tx+a}_${tz+b}`;if(this.manifest.tiles[key])candidates.push({key,d:Math.hypot((tx+a+.5)*this.size-x,(tz+b+.5)*this.size-z)})}
 candidates.sort((a,b)=>a.d-b.d);this.wanted=new Map(candidates.map((v,i)=>[v.key,i<4?'high':'low']));
 for(const [key,value] of this.loaded)if(!this.wanted.has(key)){this.dispose(value.group);this.loaded.delete(key);this.generation++;this.disposed++}
 for(const [key,request] of this.active)if(!this.wanted.has(key))request.abort();
 this.pump();
 }
 dispose(group){this.scene.remove(group);group.traverse(o=>{if(o.geometry&&!o.isSprite&&!o.userData.sharedGeometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();if(o.userData.ownedMaterial){o.material.map?.dispose();o.material.dispose()}});}
 pump(){for(const [key,lod] of this.wanted){if(this.busy>=2)break;if(this.active.has(key)||(this.loaded.get(key)?.lod===lod&&this.loaded.get(key)?.style===this.styleFor(key))||(this.failures.get(key)||0)>Date.now())continue;
 const controller=new AbortController();this.active.set(key,controller);this.busy++;
 this.load(key,lod,controller.signal).then(value=>{if(!this.wanted.has(key)||value.style!==this.styleFor(key)){this.dispose(value.group);return}const old=this.loaded.get(key);if(old)this.dispose(old.group);this.loaded.set(key,value);this.scene.add(value.group);this.generation++;this.failures.delete(key)}).catch(e=>{if(e.name!=='AbortError'){console.warn('District unavailable',key,e.message);this.failures.set(key,Date.now()+10000)}}).finally(()=>{this.active.delete(key);this.busy--;this.pump()});
 }}
 async json(url,signal){const r=await fetch(url,{signal});if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json()}
 async load(key,lod,signal){const response=await fetch(`${this.bundleRoot}${key}.bin.gz?v=riverbed-20250213-v1`,{signal});if(!response.ok)throw Error(`District HTTP ${response.status}`);let bytes=new Uint8Array(await response.arrayBuffer());if(bytes[0]===31&&bytes[1]===139)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());const headerLength=new DataView(bytes.buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+headerLength)));const meta=head.meta,group=new T.Group(),style=this.styleFor(key);group.position.set(meta.x,0,meta.z);let collisions=[],roadData=head.roadData||null,pilot=null;const replacements=style==='variants'?(this.buildingPilot.data.tiles[key]||[]):[];
 if(lod==='low'){
  let distantRoads=meta.roadSurfaces;
  if(this.roadNetwork&&meta.roadSurfacesGzip){const packed=Uint8Array.from(atob(meta.roadSurfacesGzip),c=>c.charCodeAt(0));distantRoads=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).json();}
  const grid=meta.grid,n=grid.length,step=this.manifest.step,p=[],indices=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)p.push(i*step,grid[j][i],j*step);
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){let a=j*n+i;indices.push(a,a+n,a+1,a+1,a+n,a+n+1)}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();if(meta.cover){const byMaterial={10:[],11:[],12:[]};for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const offset=(j*(n-1)+i)*6;byMaterial[meta.cover[j][i]].push(...indices.slice(offset,offset+6))}const ordered=[];for(const [m,ids] of Object.entries(byMaterial)){g.addGroup(ordered.length,ids.length,Number(m));ordered.push(...ids)}g.setIndex(ordered);group.add(new T.Mesh(g,this.materials))}else group.add(new T.Mesh(g,this.materials[11]));
  for(const [id,points] of Object.entries(meta.surfaces||{})){if(!points.length||(this.roadNetwork&&distantRoads&&Number(id)===9))continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();group.add(new T.Mesh(g,this.materials[Number(id)]))}
  if(this.roadNetwork&&distantRoads)distantRoads.forEach((points,i)=>{if(!points.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();group.add(new T.Mesh(g,this.roadMaterials[i]))});
  let boxes=style==='variants'&&this.buildingPilot?.citywide?[]:meta.boxes;if(replacements.length){const excluded=new Set(replacements.map(r=>r.index));boxes=boxes.filter((_,i)=>!excluded.has(i))}if(boxes.length){let mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),this.lowMaterial,boxes.length),o=new T.Object3D();boxes.forEach((b,i)=>{o.position.set(b[0],b[1]+b[4]/2,b[2]);o.scale.set(Math.max(.1,b[3]),b[4],Math.max(.1,b[5]));o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,buildingColour(meta,b))});mesh.computeBoundingSphere();group.add(mesh)}
 }else{
  collisions=head.collisions;collisions.forEach(b=>{const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1]);b.bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});
  const floats=new Float32Array(bytes.buffer,4+headerLength),interleaved=new T.InterleavedBuffer(floats,8),geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.InterleavedBufferAttribute(interleaved,3,0));geometry.setAttribute('normal',new T.InterleavedBufferAttribute(interleaved,3,3));geometry.setAttribute('uv',new T.InterleavedBufferAttribute(interleaved,2,6));for(const [m,start,count] of head.groups)if(count&&!(roadData&&m===9)&&!(style==='variants'&&this.buildingPilot?.citywide&&m<=8))geometry.addGroup(start,count,m);if(!(style==='variants'&&this.buildingPilot?.citywide))geometry.userData.paintCoverage=colourBuildingGeometry(geometry,head,floats,meta);geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,this.materials);mesh.receiveShadow=true;group.add(mesh);
  if(roadData)roadData.groups.forEach((points,i)=>{if(!points.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();const mesh=new T.Mesh(g,this.roadMaterials[i]);mesh.receiveShadow=true;group.add(mesh)});
 }
 if(style==='variants'&&this.buildingPilot?.citywide)pilot={count:meta.modelPlacements?meta.modelPlacements.filter(Boolean).length:meta.boxes.length,update(){}};
 if(replacements.length)pilot=await this.buildingPilot.add(key,group,lod,meta);
 const context=await addContext(meta,group,this.contextMaterials,{labels:typeof document!=='undefined'});
 // Vertex arrays now live in GPU geometries; don't retain a second JS copy.
 if(this.roadNetwork){delete meta.roadSurfaces;delete meta.roadSurfacesGzip;}
 return {group,meta,lod,style,pilot,collisions,context,roadRoutes:roadData?.routes||[]};
 }
 ground(x,z){const m=this.loaded.get(this.key(x,z))?.meta;if(!m)return null;let u=T.MathUtils.clamp((x-m.x)/this.manifest.step,0,m.grid.length-1),v=T.MathUtils.clamp((z-m.z)/this.manifest.step,0,m.grid.length-1),i=Math.min(Math.floor(u),m.grid.length-2),j=Math.min(Math.floor(v),m.grid.length-2),a=u-i,b=v-j;return m.grid[j][i]*(1-a)*(1-b)+m.grid[j][i+1]*a*(1-b)+m.grid[j+1][i]*(1-a)*b+m.grid[j+1][i+1]*a*b}
 surface(x,z,y=Infinity){
  const base=this.ground(x,z);if(base===null||!this.grade)return base;
  let best=Infinity,result=base;
  const routes=this.roadNetwork?(this.loaded.get(this.key(x,z))?.roadRoutes||[]):this.grade.routes;
  for(const route of routes)for(let i=1;i<route.samples.length;i++){
   const a=route.samples[i-1],b=route.samples[i],dx=b[1]-a[1],dz=b[2]-a[2],length2=dx*dx+dz*dz;
   const t=Math.max(0,Math.min(1,((x-a[1])*dx+(z-a[2])*dz)/length2));const distance=Math.hypot(x-a[1]-t*dx,z-a[2]-t*dz);
   if(distance>route.width/2||distance>=best)continue;
   const height=a[3]+(b[3]-a[3])*t,s=a[0]+(b[0]-a[0])*t;
   if(route.kind==='flyover'&&y<height-2)continue;
   if(route.kind==='underpass'&&s>=route.core[0]&&s<=route.core[1]&&y>=base-1)continue;
   best=distance;result=height;
  }
  return result;
 }
 blocked(x,z){const center=this.loaded.get(this.key(x,z));if(!center||center.lod!=='high')return true;const cx=Math.floor((x-center.meta.x)/this.manifest.step),cz=Math.floor((z-center.meta.z)/this.manifest.step);if(center.meta.cover?.[cz]?.[cx]===12)return true;
 const inside=(x,z,p)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])yes=!yes;return yes};
 for(const tile of this.loaded.values()){if(tile.lod!=='high')continue;const xx=x-tile.meta.x,zz=z-tile.meta.z;for(const b of tile.collisions)if(xx>=b.bounds[0]&&zz>=b.bounds[1]&&xx<=b.bounds[2]&&zz<=b.bounds[3]&&inside(xx,zz,b.p)&&!b.holes.some(p=>inside(xx,zz,p)))return true}return false;
 }
 summary(){const values=[...this.loaded.values()];return {tiles:values.length,detail:values.filter(v=>v.lod==='high').length,buildings:values.reduce((s,v)=>s+v.meta.count,0),loading:this.busy,evicted:this.disposed,water:values.reduce((s,v)=>s+(v.context?.water||0),0),metro:values.reduce((s,v)=>s+(v.context?.metro||0),0),stations:values.reduce((s,v)=>s+(v.context?.stations||0),0)}}
}
