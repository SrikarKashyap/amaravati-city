import * as T from 'three';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';

// Road paint is a permanent map-wide terrain material. Lamp positions never move.
export function buildRoadDetails(scene,city,m,data,{mobile=false}={}){
 const root=new T.Group();root.name='Permanent GIS streetlight placements';scene.add(root);
 const lampGrid=new Map(),cell=300;
 data.lamps.forEach((p,i)=>{const key=Math.floor(p[0]/cell)+','+Math.floor(p[1]/cell);if(!lampGrid.has(key))lampGrid.set(key,[]);lampGrid.get(key).push(i);});
 function near(x,z,radius){const found=[];for(let a=Math.floor((x-radius)/cell);a<=Math.floor((x+radius)/cell);a++)for(let b=Math.floor((z-radius)/cell);b<=Math.floor((z+radius)/cell);b++)for(const i of lampGrid.get(a+','+b)||[])found.push(data.lamps[i]);return found;}
 const metal=[],led=[];
 function box(parts,x,y,z,w,h,d){const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);parts.push(g.toNonIndexed());}
 function beam(a,b,r){const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av),g=new T.CylinderGeometry(r,r,delta.length(),8);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));g.translate(...av.add(bv).multiplyScalar(.5).toArray());metal.push(g.toNonIndexed());}
 beam([0,0,0],[0,9.45,0],.12);beam([0,9.4,0],[.9,10.1,0],.08);beam([.9,10.1,0],[2.4,10.1,0],.07);box(metal,0,.22,0,.38,.44,.38);box(metal,2.55,10.1,0,1.1,.18,.46);box(led,2.55,9.995,0,.94,.025,.38);
 const capacity=mobile?160:384,steel=new T.MeshStandardMaterial({color:0x414b50,metalness:.55,roughness:.55});
 const fixtures=[new T.InstancedMesh(mergeGeometries(metal),steel,capacity),new T.InstancedMesh(mergeGeometries(led),m.lamp,capacity)];
 for(const g of [...metal,...led])g.dispose();for(const mesh of fixtures){mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=!mobile;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);}
 const dummy=new T.Object3D(),farParts=[];
 for(const angle of [0,Math.PI/2]){const g=new T.PlaneGeometry(.2,9.5);g.rotateY(angle);g.translate(0,4.75,0);farParts.push(g);}
 const arm=new T.PlaneGeometry(2.7,.14);arm.translate(1.35,9.9,0);farParts.push(arm);
 const farSteel=new T.MeshBasicMaterial({color:0x414b50,side:T.DoubleSide}),farLED=m.lamp.clone();farLED.side=T.DoubleSide;
 for(const material of [farSteel,farLED]){material.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 vLampWorld;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLampWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');shader.fragmentShader='varying vec3 vLampWorld;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(distance(vLampWorld,cameraPosition)<100.) discard;');};material.customProgramCacheKey=()=> 'permanent-streetlight-v1';}
 const farHead=new T.PlaneGeometry(.95,.22);farHead.translate(2.55,10.05,0);
 const permanent=[new T.InstancedMesh(mergeGeometries(farParts),farSteel,data.lamps.length),new T.InstancedMesh(farHead,farLED,data.lamps.length)];farParts.forEach(g=>g.dispose());
 data.lamps.forEach((p,i)=>{dummy.position.set(p[0],city.ground(p[0],p[1])||0,p[1]);dummy.rotation.set(0,p[2],0);dummy.scale.setScalar(1);dummy.updateMatrix();for(const mesh of permanent)mesh.setMatrixAt(i,dummy.matrix);});
 for(const mesh of permanent){mesh.frustumCulled=false;mesh.castShadow=false;root.add(mesh);}
 const lights=Array.from({length:mobile?2:4},()=>{const light=new T.PointLight(0xffdfb8,0,32,2);root.add(light);return light;});
 let lastKey='',visibleFixtures=0,candidates=[];
 return{root,texture:m.roadPaint.texture.value,capacity,permanentFixtureCount:data.lamps.length,get visibleFixtures(){return visibleFixtures;},update(camera,day){
  const night=T.MathUtils.smoothstep(day,17.6,19.2);m.roadPaint.night.value=night;farLED.emissiveIntensity=m.lamp.emissiveIntensity;farSteel.color.set(night>.5?0x1c252e:0x414b50);
  const x=camera.position.x,z=camera.position.z,key=Math.floor(x/50)+','+Math.floor(z/50),elevation=camera.position.y-(city.ground(x,z)||0);
  if(key!==lastKey){lastKey=key;candidates=near(x,z,mobile?600:1000).filter(p=>Math.hypot(p[0]-x,p[1]-z)<(mobile?600:1000)).sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z)).slice(0,capacity);
   candidates.forEach((p,i)=>{dummy.position.set(p[0],city.ground(p[0],p[1])||0,p[1]);dummy.rotation.set(0,p[2],0);dummy.scale.setScalar(1);dummy.updateMatrix();for(const mesh of fixtures)mesh.setMatrixAt(i,dummy.matrix);});visibleFixtures=candidates.length;for(const mesh of fixtures)mesh.instanceMatrix.needsUpdate=true;
  }
  for(const mesh of fixtures)mesh.count=elevation<450?visibleFixtures:0;
  lights.forEach((light,i)=>{const p=candidates[i];light.intensity=p&&elevation<40?night*350:0;if(p)light.position.set(p[3],(city.ground(p[0],p[1])||0)+10,p[4]);});
 }};
}
