import * as T from 'three';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';
export function buildStreetscape(scene,city,architecture,m,roads){
 const root=new T.Group();root.name='Curbs, shaded walks, planting beds and street furniture';scene.add(root);const bins=new Map(),up=new T.Vector3(0,1,0),dummy=new T.Object3D(),surfaces=[];
 const stone=new T.MeshStandardMaterial({color:0xc6c7bb,roughness:.92}),tactile=new T.MeshStandardMaterial({color:0xbdb16a,roughness:.9}),mulch=m.bark.clone();mulch.color.set(0x655947);const steel=m.dark,paint=m.paint;
 const add=(g,mat)=>{g=g.index?g.toNonIndexed():g;const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=[];for(let i=0;i<p.count;i++){if(Math.abs(n.getY(i))>.6)uv.push(p.getX(i)/2,p.getZ(i)/2);else uv.push((p.getX(i)+p.getZ(i))/2,p.getY(i)/2);}g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(!bins.has(mat))bins.set(mat,[]);bins.get(mat).push(g)};
 function box(x,y,z,w,h,d,mat=stone,angle=0){const g=new T.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y+h/2,z);add(g,mat)}
 function beam(a,b,r,mat=steel){const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va),g=new T.CylinderGeometry(r,r,d.length(),8);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()));g.translate(...va.add(vb).multiplyScalar(.5).toArray());add(g,mat)}
 const routes=roads.map(r=>[r.a,r.b,r.c,r.d]);
 function nearJunction(x,z){return routes.some(([a,b,c,d])=>a!==c&&Math.abs(z-b)<18&&x>=a-18&&x<=c+18)&&routes.some(([a,b,c,d])=>a===c&&Math.abs(x-a)<18&&z>=b-18&&z<=d+18)}
 for(const r of roads){const{a,b,c,d,L,ux,uz}=r;for(let s=0;s<L;s+=8){const x=a+ux*(s+4),z=b+uz*(s+4),y=city.ground(x,z)||0;if(nearJunction(x,z))continue;
  for(const side of[-1,1]){const px=x-uz*side*12.6,pz=z+ux*side*12.6;box(px,y+.13,pz,8,.16,5.2,m.stone,-Math.atan2(uz,ux));box(x-uz*side*9.8,y+.12,z+ux*side*9.8,8,.28,.22,stone,-Math.atan2(uz,ux));box(x-uz*side*15.3,y+.1,z+ux*side*15.3,8,.22,.18,stone,-Math.atan2(uz,ux));
   if(s%40===0){box(x-uz*side*9.55,y+.16,z+ux*side*9.55,.65,.035,.32,steel,-Math.atan2(uz,ux));for(let k=-2;k<=2;k++)box(x-uz*side*9.55+ux*k*.1,y+.196,z+ux*side*9.55+uz*k*.1,.025,.008,.29,stone,-Math.atan2(uz,ux));}
  }
 }surfaces.push(r);}
 // Crosswalks, tactile warnings and signal hardware at the four civic cross streets.
 const signalMaterials=[0xa64536,0x927343,0x56725d].map((c,i)=>new T.MeshStandardMaterial({color:c,emissive:[0xff1b05,0xffa523,0x43de73][i],emissiveIntensity:.2}));
 for(const x of[-13110,-11985])for(const z of[-2770,-1710,-470,980]){
  const y=city.ground(x,z)||0;for(const side of[-1,1]){for(let k=-4;k<=4;k++){box(x+k*1.85,y+.165,z+side*15,1,.025,3.5,paint);box(x+side*15,y+.165,z+k*1.85,3.5,.025,1,paint);}
   for(const dx of[-1,1]){const px=x+dx*12.5,pz=z+side*19;box(px,y+.23,pz,3.8,.025,1.0,tactile);for(let i=-5;i<=5;i++)for(let j=-1;j<=1;j++){const g=new T.CylinderGeometry(.045,.045,.016,6);g.translate(px+i*.28,y+.264,pz+j*.28);add(g,tactile)}beam([px,y,pz],[px,y+4.6,pz],.075);box(px,y+3.5,pz,.27,.9,.24,steel);for(let i=0;i<3;i++){const g=new T.CircleGeometry(.075,12);g.translate(px,y+4.2-i*.26,pz-.126);add(g,signalMaterials[i]);}}
  }
 }
 const assembly=architecture.models.find(r=>r.canopy),cx=assembly.group.position.x,cz=assembly.group.position.z,shrubs=[],flowers=[];
 for(let z=cz-201;z>-2770;z-=2){const y=city.ground(cx,z)||0;for(const side of[-1,1]){box(cx+side*9.75,y+.13,z,.18,.24,2.03,stone);box(cx+side*12.1,y+.04,z,3.8,.10,2.03,mulch);box(cx+side*14.15,y+.13,z,.18,.24,2.03,stone);shrubs.push([cx+side*12.1,z]);if(Math.floor(-z/2)%3===0)flowers.push([cx+side*12.1,z]);}}
 for(const radius of[195,233])for(let a=0;a<Math.PI*2;a+=1.6/radius){const x=cx+Math.cos(a)*radius,z=cz+Math.sin(a)*radius;if(Math.abs(x-cx)<13&&z<cz)continue;shrubs.push([x,z]);}
 // Botanical leaf clusters at human height, rather than solid green hedge boxes.
 let seed=77;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};const leafParts=[];for(let i=0;i<70;i++){const a=rand()*6.28,r=Math.cbrt(rand())*.8,g=new T.PlaneGeometry(.22,.45);g.rotateX(rand()*3.14);g.rotateY(rand()*6.28);g.rotateZ(rand()*6.28);g.translate(Math.cos(a)*r,.5+rand()*.65,Math.sin(a)*r);leafParts.push(g)}const shrubGeo=mergeGeometries(leafParts);leafParts.forEach(g=>g.dispose());const shrubMat=m.leaf.clone();shrubMat.color.set(0xa5b290);const hedge=new T.InstancedMesh(shrubGeo,shrubMat,shrubs.length);for(let i=0;i<shrubs.length;i++){const[x,z]=shrubs[i];dummy.position.set(x,(city.ground(x,z)||0)+.1,z);dummy.scale.set(1,.8+rand()*.3,1);dummy.rotation.set(0,rand()*6.28,0);dummy.updateMatrix();hedge.setMatrixAt(i,dummy.matrix)}hedge.castShadow=hedge.receiveShadow=true;hedge.computeBoundingSphere();root.add(hedge);
 const blossomMat=new T.MeshStandardMaterial({color:0xb86088,side:T.DoubleSide,roughness:.9});for(const[x,z]of flowers){const y=city.ground(x,z)||0;for(let i=0;i<7;i++){const g=new T.PlaneGeometry(.17,.17);g.rotateX(rand()*3.14);g.rotateY(rand()*6.28);g.translate(x+(rand()-.5)*1.2,y+.9+rand()*.3,z+(rand()-.5)*1.2);add(g,blossomMat)}}
 function bench(x,z,angle){const y=city.ground(x,z)||0;for(let i=-2;i<=2;i++){box(x,y+.48,z+i*.11,2.2,.075,.085,m.wood,angle);box(x,y+.78+i*.1,z-.3,2.2,.075,.075,m.wood,angle);}for(const side of[-1,1]){box(x+side*.8,y+.12,z,.09,.36,.54,steel,angle);box(x+side*.8,y+.5,z-.27,.07,.68,.07,steel,angle);}}
 for(let z=cz-245;z>-2735;z-=48)for(const side of[-1,1]){bench(cx+side*8.1,z,Math.PI/2);const y=city.ground(cx+side*8,z)||0;box(cx+side*8,y+.1,z+4,.42,.85,.42,steel);}
 for(let a=0;a<Math.PI*2;a+=.25){const x=cx+189*Math.cos(a),z=cz+189*Math.sin(a);if(Math.abs(x-cx)<12&&z<cz)continue;bench(x,z,-a);}
 // Human-scale bridge joints, balustrades, low lights and precise threshold paving.
 for(let z=cz-190;z<cz-84;z+=2.4){const y=assembly.group.position.y;box(cx,y+.302,z,18,.008,.018,steel);for(const side of[-1,1]){box(cx+side*9,y+.35,z,.05,.8,.05,steel);box(cx+side*8.5,y+.325,z,.4,.035,.18,m.lamp);}}
 for(const side of[-1,1]){beam([cx+side*9,assembly.group.position.y+1.17,cz-191],[cx+side*9,assembly.group.position.y+1.17,cz-82],.035,m.silver);}
 for(const[material,gs]of bins){const mesh=new T.Mesh(mergeGeometries(gs),material);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);gs.forEach(g=>g.dispose())}
 return{root,shrubCount:shrubs.length,update(seconds){const t=seconds%52;signalMaterials[0].emissiveIntensity=t>27?2:.1;signalMaterials[1].emissiveIntensity=t>24&&t<28?2:.1;signalMaterials[2].emissiveIntensity=t<24?2:.1;},surface(x,z){for(const r of surfaces){const t=T.MathUtils.clamp(((x-r.a)*r.ux+(z-r.b)*r.uz)/r.L,0,1),d=Math.hypot(x-r.a-(r.c-r.a)*t,z-r.b-(r.d-r.b)*t);if(d>9.6&&d<15.3)return(city.ground(x,z)||0)+.29}return null}};
}
