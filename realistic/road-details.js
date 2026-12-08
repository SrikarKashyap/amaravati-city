import * as T from 'three';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';

// Markings are painted into the existing terrain shader, never overlaid as road meshes.
export function buildRoadDetails(scene,city,m,data,{mobile=false}={}){
 const root=new T.Group();root.name='GIS-aligned streetlights';scene.add(root);
 const span=mobile?128:256,size=mobile?1024:2048,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d',{alpha:false}),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.NoColorSpace;texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;texture.anisotropy=mobile?2:8;
 m.roadPaint.texture.value.dispose();m.roadPaint.texture.value=texture;
 const grid=new Map(),lampGrid=new Map(),cell=300;
 const addIndex=(index,x,z,value)=>{const key=x+','+z;if(!index.has(key))index.set(key,[]);index.get(key).push(value);};
 data.paths.forEach((path,index)=>{const xs=path[0].map(p=>p[0]),zs=path[0].map(p=>p[1]);for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++)addIndex(grid,x,z,index);});
 data.lamps.forEach((p,i)=>addIndex(lampGrid,Math.floor(p[0]/cell),Math.floor(p[1]/cell),i));
 const near=(index,x,z,radius)=>{const found=new Set();for(let a=Math.floor((x-radius)/cell);a<=Math.floor((x+radius)/cell);a++)for(let b=Math.floor((z-radius)/cell);b<=Math.floor((z+radius)/cell);b++)for(const i of index.get(a+','+b)||[])found.add(i);return [...found];};
 const metal=[],led=[];
 function box(parts,x,y,z,w,h,d){const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);parts.push(g.toNonIndexed());}
 function beam(a,b,r){const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av),g=new T.CylinderGeometry(r,r,delta.length(),8);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));g.translate(...av.add(bv).multiplyScalar(.5).toArray());metal.push(g.toNonIndexed());}
 beam([0,0,0],[0,9.45,0],.12);beam([0,9.4,0],[.9,10.1,0],.08);beam([.9,10.1,0],[2.4,10.1,0],.07);box(metal,0,.22,0,.38,.44,.38);box(metal,2.55,10.1,0,1.1,.18,.46);box(led,2.55,9.995,0,.94,.025,.38);
 const capacity=mobile?160:384,steel=new T.MeshStandardMaterial({color:0x414b50,metalness:.55,roughness:.55});
 const fixtures=[new T.InstancedMesh(mergeGeometries(metal),steel,capacity),new T.InstancedMesh(mergeGeometries(led),m.lamp,capacity)];
 for(const g of [...metal,...led])g.dispose();for(const mesh of fixtures){mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=!mobile;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);}
 const dummy=new T.Object3D();let lastKey='',visibleFixtures=0;
 function offset(line,lateral){return line.map((p,i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)||1;return[p[0]-dz/length*lateral,p[1]+dx/length*lateral];});}
 function stroke(line,lateral,width,color,dashed=false){const path=offset(line,lateral);ctx.beginPath();for(let i=0;i<path.length;i++)ctx[i?'lineTo':'moveTo'](...path[i]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dashed?[3,6]:[]);ctx.lineDashOffset=0;ctx.stroke();}
 function arrows(line,lanes){let travelled=0,next=35;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(!length)continue;while(next<travelled+length){const t=(next-travelled)/length,ux=dx/length,uz=dz/length,cx=a[0]+dx*t,cz=a[1]+dz*t;for(const lane of lanes===4?[-5.05,-1.7,1.7,5.05]:[-1.7,1.7]){const sign=lane<0?1:-1,x=cx-uz*lane,z=cz+ux*lane;const arrow=[[-1.4,-.13],[.3,-.13],[.3,-.65],[1.6,0],[.3,.65],[.3,.13],[-1.4,.13]];ctx.beginPath();arrow.forEach(([s,l],k)=>ctx[k?'lineTo':'moveTo'](x+ux*s*sign-uz*l,z+uz*s*sign+ux*l));ctx.closePath();ctx.fillStyle='#ff0000';ctx.fill();}next+=95;}travelled+=length;}}
 function redraw(x,z){
  const minX=x-span/2,minZ=z-span/2,scale=size/span;ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,size,size);ctx.setTransform(scale,0,0,scale,-minX*scale,-minZ*scale);ctx.lineCap='butt';ctx.lineJoin='round';ctx.globalCompositeOperation='source-over';
  for(const index of near(grid,x,z,span*.8)){const[line,half,lanes]=data.paths[index];stroke(line,half,.15,'#ff0000');stroke(line,-half,.15,'#ff0000');if(lanes===4){stroke(line,-3.4,.13,'#ff0000',true);stroke(line,3.4,.13,'#ff0000',true);stroke(line,-.13,.1,'#00ff00');stroke(line,.13,.1,'#00ff00');}else stroke(line,0,.13,'#ff0000',true);arrows(line,lanes);}
  ctx.setLineDash([]);ctx.globalCompositeOperation='lighter';
  for(const index of near(lampGrid,x,z,span*.8)){const lamp=data.lamps[index],gradient=ctx.createRadialGradient(lamp[3],lamp[4],0,lamp[3],lamp[4],8);gradient.addColorStop(0,'rgba(0,0,255,.4)');gradient.addColorStop(1,'rgba(0,0,255,0)');ctx.fillStyle=gradient;ctx.fillRect(lamp[3]-8,lamp[4]-8,16,16);}
  ctx.globalCompositeOperation='source-over';ctx.setTransform(1,0,0,1,0,0);m.roadPaint.bounds.value.set(minX,minZ,span,span);texture.needsUpdate=true;
 }
 return{root,texture,capacity,get visibleFixtures(){return visibleFixtures;},update(camera,day,focus=camera.position){m.roadPaint.night.value=T.MathUtils.smoothstep(day,17.6,19.2);const x=Math.floor(focus.x/16)*16+8,z=Math.floor(focus.z/16)*16+8,key=x+','+z;if(key===lastKey)return;lastKey=key;redraw(x,z);
  const candidates=near(lampGrid,focus.x,focus.z,mobile?600:1000).map(i=>data.lamps[i]).filter(p=>Math.hypot(p[0]-focus.x,p[1]-focus.z)<(mobile?600:1000)).sort((a,b)=>Math.hypot(a[0]-focus.x,a[1]-focus.z)-Math.hypot(b[0]-focus.x,b[1]-focus.z)).slice(0,capacity);
  candidates.forEach((p,i)=>{dummy.position.set(p[0],city.ground(p[0],p[1])||0,p[1]);dummy.rotation.set(0,p[2],0);dummy.scale.setScalar(1);dummy.updateMatrix();for(const mesh of fixtures)mesh.setMatrixAt(i,dummy.matrix);});visibleFixtures=candidates.length;for(const mesh of fixtures){mesh.count=visibleFixtures;mesh.instanceMatrix.needsUpdate=true;}
 }};
}
