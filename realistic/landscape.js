import * as T from 'three';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';
const PI=Math.PI;
export function buildLandscape(scene,city,architecture,m,urban=null,{impostors=false,preparedPoints=null}={}){
 let seed=8871;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const root=new T.Group();root.name='Photographic foliage and landscaping';scene.add(root);if(preparedPoints)preparedPoints=preparedPoints.filter(p=>!(architecture.publicSpaces||[]).some(s=>s.site==='quantum-centre'&&s.noTrees&&Math.abs(p.x-s.x)<s.w/2&&Math.abs(p.z-s.z)<s.d/2));const patches=[],treePoints=preparedPoints?(impostors?preparedPoints:preparedPoints.map(p=>({...p,color:new T.Color(0xc1ccb3)}))):[],dummy=new T.Object3D();
 const template=new T.Group(),trunks=[],leaves=[];
 function branch(a,b,r1,r2){const d=new T.Vector3(...b).sub(new T.Vector3(...a)),g=new T.CylinderGeometry(r2,r1,d.length(),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));g.translate(...a.map((v,i)=>(v+b[i])/2));trunks.push(g)}
 branch([0,0,0],[0,6,0],.27,.10);
 for(let i=0;i<18;i++){const a=i*2.399,y=3+rand()*3,end=[Math.cos(a)*(1.5+rand()*2),6+rand()*3,Math.sin(a)*(1.5+rand()*2)];branch([0,y,0],end,.12,.025);}
 for(let i=0;i<800;i++){
  const a=rand()*2*PI,r=Math.cbrt(rand())*3.3,v=rand()*2-1,hh=Math.sqrt(1-v*v),g=new T.PlaneGeometry(.4+rand()*.25,.9+rand()*.5);g.rotateX(rand()*PI);g.rotateY(rand()*2*PI);g.rotateZ(rand()*PI);g.translate(Math.cos(a)*r*hh,6.4+v*r*.9,Math.sin(a)*r*hh);leaves.push(g);
 }
 const trunkGeo=mergeGeometries(trunks),leafGeo=mergeGeometries(leaves);[...trunks,...leaves].forEach(g=>g.dispose());
 const assembly=architecture.models.find(r=>r.canopy),cx=assembly.group.position.x,cz=assembly.group.position.z;
 const corridors=[[-13110,-3900,-13110,1500],[-11985,-3900,-11985,1500],[-13110,-2770,-11985,-2770],[-13110,-1710,-11985,-1710],[-13110,-470,-11985,-470],[-13110,980,-11985,980]];
 const onRoad=(x,z)=>corridors.some(([a,b,c,d])=>{const dx=c-a,dz=d-b,t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a-t*dx,z-b-t*dz)<15});
 const onApproach=(x,z)=>Math.abs(x-cx)<11&&z<cz-185&&z>-2775;
 const blockedTree=(x,z)=>(architecture.publicSpaces||[]).some(p=>p.noTrees&&Math.abs(x-p.x)<p.w/2&&Math.abs(z-p.z)<p.d/2)||urban?.onRoad(x,z)||urban?.waterAt(x,z)||urban?.blocked(x,z,5)||architecture.colliders.some(b=>Math.abs(x-b.x)<b.w/2+5&&Math.abs(z-b.z)<b.d/2+5)||architecture.models.some(b=>b.water&&Math.hypot(x-b.water.x,z-b.water.z)<194)||onRoad(x,z)||onApproach(x,z);
 // Keep woodland out of mapped occupied footprints and winding public garden walks.
 const gardenPath=(x,z)=>z>cz+240&&z<1200&&Math.abs(x-(cx+Math.sin((z-cz)*.0026)*105))<6;
 const mappedBuilding=(x,z)=>{const t=city.loaded.get(city.key(x,z))?.meta;if(!t)return false;return t.boxes.some((b,i)=>{const fit=t.modelPlacements?.[i];if(fit===null||city.omitBuilding?.('',i,t.x+b[0],t.z+b[2]))return false;return Math.abs(x-t.x-(fit?.[0]??b[0]))<(fit?.[2]??b[3])/2+3&&Math.abs(z-t.z-(fit?.[1]??b[2]))<(fit?.[3]??b[5])/2+3;});};
 const keys=new Set();
 function plant(x,z,scale=1.8){if(blockedTree(x,z)||gardenPath(x,z)||mappedBuilding(x,z))return;const k=Math.round(x/7)+':'+Math.round(z/7);if(keys.has(k))return;keys.add(k);treePoints.push({x,z,y:city.ground(x,z)||0,scale,angle:rand()*6.28,color:new T.Color().setHSL(.24+rand()*.035,.12,.78+rand()*.13)});}
 if(!preparedPoints){
 for(const r of architecture.models){const s=r.site;if(!s.bounds)continue;const[x,z]=s.world,w=s.bounds[2]-s.bounds[0],d=s.bounds[3]-s.bounds[1];
  const points=[];if(r.canopy){for(let i=0;i<92;i++){const a=i/92*2*PI;if(Math.abs(Math.cos(a))<.06||Math.abs(Math.sin(a))<.06)continue;points.push([x+200*Math.cos(a),z+200*Math.sin(a)])}}
  else {for(let zz=-d*.45;zz<d*.46;zz+=15)for(const xx of[-w*.46,w*.46])points.push([x+xx,z+zz]);for(let xx=-w*.4;xx<w*.41;xx+=17)for(const zz of[-d*.46,d*.46])points.push([x+xx,z+zz]);}
  for(let i=0;i<60;i++){const xx=x+(rand()-.5)*(w+100),zz=z+(rand()-.5)*(d+100);if(!blockedTree(xx,zz))points.push([xx,zz])}
  for(const[xx,zz]of points){const k=Math.round(xx/7)+':'+Math.round(zz/7);if(keys.has(k)||blockedTree(xx,zz))continue;keys.add(k);treePoints.push({x:xx,z:zz,y:city.ground(xx,zz)||0,scale:.7+rand()*.6,angle:rand()*6.28,color:new T.Color().setHSL(.23+rand()*.055,.18+rand()*.15,.43+rand()*.16)});}
 }
 // Mature park woodland and overlapping avenues follow the green-spine composition.

 for(const p of treePoints){p.scale*=1.65;p.color.setHSL(.24+rand()*.035,.12,.78+rand()*.13)}
 for(const radius of[203,220,241,264])for(let a=0;a<PI*2;a+=16/radius)plant(cx+radius*Math.cos(a),cz+radius*Math.sin(a),1.55+rand()*.45);
 for(let z=cz-250;z>-2770;z-=15)for(const side of[-1,1]){plant(cx+side*14.8,z,1.85+rand()*.2);plant(cx+side*36,z-7,1.55+rand()*.3);}
 // Continuous overlapping crowns, with irregular meadow clearings rather than a tree grid.
 for(let x=cx-1050;x<cx+1050;x+=13.5)for(let z=-4050;z<1800;z+=13.5){
  const xx=x+(rand()-.5)*12,zz=z+(rand()-.5)*12;
  const ring=Math.hypot(xx-cx,zz-cz);if(ring<275||urban?.developmentAt(xx,zz)||(urban&&!urban.greenAt(xx,zz)))continue;
  const clearing=Math.sin(xx*.008+Math.sin(zz*.004)*2)+Math.cos(zz*.009-xx*.003);
  const edge=Math.min(xx-(cx-1050),cx+1050-xx,zz+4050,1800-zz);if(clearing>1.48||rand()<.08||rand()>Math.min(1,Math.max(0,edge)/230))continue;
  const n=treePoints.length;plant(xx,zz,1.65+rand()*.65);if(treePoints.length>n)treePoints.at(-1).woodland=true;
 }
 // Paired flowering avenues articulate the ceremonial spine and cross-park promenades.
 for(let z=cz+265;z<1250;z+=11)for(const side of[-1,1]){const x=cx+Math.sin((z-cz)*.0026)*105+side*14;const n=treePoints.length;plant(x,z,1.7+rand()*.35);if(treePoints.length>n)treePoints.at(-1).flowering=true;}
 for(const p of treePoints)if(!p.flowering&&p.z>cz+240&&Math.abs(p.x-(cx+Math.sin((p.z-cz)*.0026)*105))<38)p.flowering=true;
 }
 const walks=[];for(let z=cz+245;z<1200;z+=8){const x=cx+Math.sin((z-cz)*.0026)*105;if(onRoad(x,z)||blockedTree(x,z))continue;const g=new T.PlaneGeometry(7,8.8);g.rotateX(-PI/2);g.rotateY(-Math.atan(Math.cos((z-cz)*.0026)*105*.0026));g.translate(x,(city.ground(x,z)||0)+.08,z);walks.push(g)}
 if(walks.length){const g=mergeGeometries(walks),mesh=new T.Mesh(g,m.stone);mesh.receiveShadow=true;root.add(mesh);walks.forEach(g=>g.dispose());}
 if(!preparedPoints){
 for(const[a,b,c,d]of corridors){const dx=c-a,dz=d-b,L=Math.hypot(dx,dz);for(let s=10;s<L;s+=19)for(const side of[-1,1])plant(a+dx*s/L-dz/L*side*19,b+dz*s/L+dx/L*side*19,1.5+rand()*.4)}
 // Street trees add shade across the city without turning development plots into woodland.
 for(const line of urban?.trafficLines||[]){let distance=0,next=18;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;while(next<distance+L){const t=(next-distance)/L,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;for(const side of[-1,1])for(const offset of[17,23,30,38]){const xx=x-(b[1]-a[1])/L*side*offset,zz=z+(b[0]-a[0])/L*side*offset;if(urban.onRoad(xx,zz))continue;plant(xx,zz,1.05+rand()*.35);break;}next+=29;}distance+=L;}}
 // Regional park canopies follow official passive/active green parcels.
 for(const p of urban?.greens||[]){if(!p.regional)continue;const [x0,z0,x1,z1]=p.bounds;for(let x=x0+20;x<x1;x+=46)for(let z=z0+20;z<z1;z+=46){const xx=x+(rand()-.5)*20,zz=z+(rand()-.5)*20;if(urban.greenAt(xx,zz)&&!urban.developmentAt(xx,zz)){const n=treePoints.length;plant(xx,zz,1.15+rand()*.8);if(treePoints.length>n)treePoints.at(-1).woodland=true;}}}
 // Spatial tree batches share a single prototype; dense canopy remains affordable.
 for(const p of treePoints){const v=Math.abs(Math.sin(p.x*.017+p.z*.011));p.species=p.flowering?'jacaranda':!p.woodland&&v>.91?'palm':!p.woodland&&v<.12?'columnar':v>.62?'jacaranda':'broadleaf';p.crownScale=p.species==='broadleaf'?.85+v*.4:1;}
 }
 const bins=new Map();for(const p of treePoints){const k=Math.floor(p.x/400)+':'+Math.floor(p.z/400);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p)}
 const treeGroups=[];for(const[k,points]of (impostors?[]:bins)){const group=new T.Group(),bark=new T.InstancedMesh(trunkGeo,m.bark,points.length),foliage=new T.InstancedMesh(leafGeo,m.leaf,points.length);for(let i=0;i<points.length;i++){const p=points[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.scale,p.scale,p.scale);dummy.rotation.set(0,p.angle,0);dummy.updateMatrix();bark.setMatrixAt(i,dummy.matrix);foliage.setMatrixAt(i,dummy.matrix);foliage.setColorAt(i,p.color)}bark.castShadow=bark.receiveShadow=true;foliage.castShadow=foliage.receiveShadow=true;bark.computeBoundingSphere();foliage.computeBoundingSphere();group.add(bark,foliage);root.add(group);treeGroups.push({group,x:points[0].x,z:points[0].z});}
 if(impostors){trunkGeo.dispose();leafGeo.dispose();}
 const wind={value:0};m.leaf.onBeforeCompile=shader=>{shader.uniforms.uWind=wind;shader.vertexShader='uniform float uWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=sin(uWind*1.1+position.y*.7+position.z*.6)*.055*max(position.y-3.,0.);');};m.leaf.customProgramCacheKey=()=> 'amaravati-leaf-wind-v1';
 // Tapered grass blades remain close to the walker, with a photographic turf base.
 const blade=new T.BufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute([-.025,0,0,.025,0,0,.018,.22,.01,.018,.22,.01,.025,0,0,.055,.4,.025],3));blade.computeVertexNormals();
 const grassMat=new T.MeshStandardMaterial({color:0x57723d,side:T.DoubleSide,roughness:.95});
 const grass=new T.InstancedMesh(blade,grassMat,14000);grass.castShadow=false;grass.receiveShadow=true;grass.instanceMatrix.setUsage(T.DynamicDrawUsage);grass.frustumCulled=false;root.add(grass);grass.count=0;
 let lastX=Infinity,lastZ=Infinity;function updateGrass(camera,enabled){if(!enabled){grass.visible=false;return}grass.visible=true;if(Math.hypot(camera.position.x-lastX,camera.position.z-lastZ)<8)return;lastX=camera.position.x;lastZ=camera.position.z;let count=0;for(let i=0;i<14000;i++){const a=rand()*2*PI,r=Math.sqrt(rand())*45,x=lastX+Math.cos(a)*r,z=lastZ+Math.sin(a)*r;if((Math.abs(x-cx)<11&&z<cz-180&&z>-2775)||blockedTree(x,z)||architecture.grounds.some(g=>Math.abs(x-g.x)<g.w/2+1&&Math.abs(z-g.z)<g.d/2+1))continue;const tile=city.loaded.get(city.key(x,z))?.meta;if(!tile)continue;const ix=Math.floor((x-tile.x)/city.manifest.step),iz=Math.floor((z-tile.z)/city.manifest.step);if(tile.cover?.[iz]?.[ix]!==10)continue;dummy.position.set(x,(city.ground(x,z)||0)+.02,z);dummy.rotation.set(0,rand()*6.28,0);dummy.scale.setScalar(.6+rand()*.7);dummy.updateMatrix();grass.setMatrixAt(count++,dummy.matrix)}grass.count=count;grass.instanceMatrix.needsUpdate=true;}
 const lamps=[];for(const r of architecture.models){if(!r.site.world)continue;const[x,z]=r.site.world;if(r.site.id.startsWith('quantum-')&&r.site.id!=='quantum-centre')continue;const radius=r.canopy?205:Math.min(150,r.radius||80);for(let i=0;i<16;i++){const a=(i+.35)/16*2*PI,xx=x+Math.cos(a)*radius,zz=z+Math.sin(a)*radius,y=city.ground(xx,zz)||0;lamps.push({x:xx,z:zz,y})}}
 const pole=new T.InstancedMesh(new T.CylinderGeometry(.07,.11,7,6),m.dark,lamps.length),light=new T.InstancedMesh(new T.BoxGeometry(1.1,.12,.45),m.lamp,lamps.length);for(let i=0;i<lamps.length;i++){const p=lamps[i];dummy.position.set(p.x,p.y+3.5,p.z);dummy.scale.setScalar(1);dummy.rotation.set(0,0,0);dummy.updateMatrix();pole.setMatrixAt(i,dummy.matrix);dummy.position.set(p.x+.38,p.y+7,p.z);dummy.updateMatrix();light.setMatrixAt(i,dummy.matrix)}pole.computeBoundingSphere();light.computeBoundingSphere();root.add(pole,light);
 return{root,treeCount:treePoints.length,treePoints,grass,treeGroups,update(camera,time,walking,quality){wind.value=time;for(const t of treeGroups)t.group.visible=Math.hypot(camera.position.x-t.x,camera.position.z-t.z)<(quality==='high'?3000:quality==='low'?850:1800);updateGrass(camera,walking&&quality!=='low')},setVisible(v){root.visible=v}};
}
