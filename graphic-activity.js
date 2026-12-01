import * as T from 'three';
// Deliberately oversized cartographic activity: readable at neighbourhood scale.
export function buildGraphicActivity(scene,sites,graphics){
 const root=new T.Group();root.name='Illustrated construction crews';scene.add(root);
 const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,6,4),dummy=new T.Object3D(),groups=[];
 const materials={yellow:new T.MeshStandardMaterial({color:'#edc638',roughness:.85}),orange:new T.MeshStandardMaterial({color:'#f28c38',roughness:.9}),dark:new T.MeshStandardMaterial({color:'#35454c',roughness:.9}),white:new T.MeshStandardMaterial({color:'#f4f1d8',roughness:.9}),dust:new T.MeshBasicMaterial({color:'#c7c4b4',transparent:true,opacity:.18,depthWrite:false})};
 function batch(parent,kind,n,shape=box){const m=new T.InstancedMesh(shape,materials[kind],n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;parent.add(m);return m}
 function put(mesh,i,x,y,z,w,h,d,yaw=0){dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}
 for(const site of sites){if(!['agc-e-01b','agc-f-01','agc-e-11','agc-e-12'].includes(site.id))continue;const g=graphics[site.id];if(!g)continue;
  const parent=new T.Group();parent.position.set(g.x,g.y,g.z);parent.scale.set(g.xz,g.up,g.xz);root.add(parent);
  const narrow=site.id==='agc-e-11'||site.id==='agc-e-12',rx=narrow?53:116,rz=narrow?135:115;
  groups.push({parent,rx,rz,workers:batch(parent,'orange',12),helmets:batch(parent,'white',12,sphere),truckBody:batch(parent,'yellow',4),truckCab:batch(parent,'white',4),truckWheels:batch(parent,'dark',8),digBody:batch(parent,'yellow',2),digTracks:batch(parent,'dark',2),digArms:batch(parent,'yellow',4),digBucket:batch(parent,'dark',2),dust:batch(parent,'dust',16,sphere)});
 }
 function loop(t,rx,rz){const lengths=[rx*2,rz*2,rx*2,rz*2],total=4*(rx+rz);let u=((t%1)+1)%1*total;for(let edge=0;edge<4;edge++){if(u<=lengths[edge]){const v=u/lengths[edge];return edge===0?[-rx+v*rx*2,-rz,0]:edge===1?[rx,-rz+v*rz*2,-Math.PI/2]:edge===2?[rx-v*rx*2,rz,Math.PI]:[-rx,rz-v*rz*2,Math.PI/2]}u-=lengths[edge]}return[-rx,-rz,0]}
 function update(t){for(let j=0;j<groups.length;j++){const a=groups[j];
  for(let i=0;i<4;i++){const[x,z,yaw]=loop(t*.025+i*.25+j*.13,a.rx,a.rz),dx=Math.cos(yaw),dz=-Math.sin(yaw);put(a.truckBody,i,x,2,z,15,2.8,6.4,yaw);put(a.truckCab,i,x+dx*8,2.4,z+dz*8,5,3.8,6.8,yaw);for(let k=0;k<2;k++)put(a.truckWheels,i*2+k,x+dx*(k?5:-5),.8,z+dz*(k?5:-5),2,1.6,7,yaw)}
  for(let i=0;i<12;i++){const[x,z,yaw]=loop(t*.012+i/12+j*.17,a.rx-12,a.rz-10),bob=.12*Math.sin(t*7+i);put(a.workers,i,x,1.7+bob,z,2.5,2.8,2,yaw);put(a.helmets,i,x,3.6+bob,z,1.7,.65,1.7)}
  for(let i=0;i<2;i++){const side=i?-1:1,x=side*(a.rx-14),z=side*45,angle=Math.sin(t*.7+i+j)*.6,dx=Math.cos(angle),dz=-Math.sin(angle),dip=.8+.7*Math.sin(t*1.1+i);
   put(a.digTracks,i,x,.7,z,11,1.2,7);put(a.digBody,i,x,2.2,z,8,2.3,6,angle);put(a.digArms,i*2,x+dx*5,4,z+dz*5,11,.9,1.2,angle);put(a.digArms,i*2+1,x+dx*10,3-dip,z+dz*10,1.2,4,1.2,angle);put(a.digBucket,i,x+dx*11,1.1,z+dz*11,4,1.7,3.5,angle);
   for(let k=0;k<8;k++){const life=((t*.35+k/8+i*.3)%1),r=(1-life)*2.8;put(a.dust,i*8+k,x+dx*12+Math.sin(k*2)*life*8,1+life*7,z+dz*12+life*5,r,r*.55,r)}
  }
  for(const mesh of a.parent.children)mesh.instanceMatrix.needsUpdate=true;
 }}
 update(0);return{root,update,workers:groups.length*12,trucks:groups.length*4,excavators:groups.length*2};
}
