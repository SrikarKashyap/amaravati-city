import * as T from 'three';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';

// Road paint is a permanent map-wide terrain material. Lamp positions never move.
export function buildRoadDetails(scene,city,m,data,{mobile=false}={}){
 const root=new T.Group();root.name='Permanent GIS streetlight placements';scene.add(root);

 // Smooth source polygons and fixed vector lane paint share one explicit road elevation.
 if(data.surfaces){
  const baseBins=new Map(),paintBins=new Map(),lift=.36;
  const push=(bins,key,values,uv)=>{if(!bins.has(key))bins.set(key,{positions:[],uv:[]});const b=bins.get(key);b.positions.push(...values);b.uv.push(...uv);};
  function tri(a,b,c,depth=0){const ab=Math.hypot(a[0]-b[0],a[1]-b[1]),bc=Math.hypot(b[0]-c[0],b[1]-c[1]),ca=Math.hypot(c[0]-a[0],c[1]-a[1]);if(Math.max(ab,bc,ca)>64&&depth<20){if(ab>=bc&&ab>=ca){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];tri(a,m,c,depth+1);tri(m,b,c,depth+1);}else if(bc>=ca){const m=[(b[0]+c[0])/2,(b[1]+c[1])/2];tri(a,b,m,depth+1);tri(a,m,c,depth+1);}else{const m=[(c[0]+a[0])/2,(c[1]+a[1])/2];tri(a,b,m,depth+1);tri(m,b,c,depth+1);}return;}const key=Math.floor((a[0]+b[0]+c[0])/6000)+','+Math.floor((a[1]+b[1]+c[1])/6000),positions=[],uv=[];for(const [x,z]of[a,b,c]){positions.push(x,(city.ground(x,z)||0)+lift,z);uv.push(x/3,z/3);}push(baseBins,key,positions,uv);}
  for(const poly of data.surfaces){const shape=new T.Shape(poly[0].map(p=>new T.Vector2(p[0],-p[1])));for(const hole of poly.slice(1))shape.holes.push(new T.Path(hole.map(p=>new T.Vector2(p[0],-p[1]))));const indexed=new T.ShapeGeometry(shape),geo=indexed.toNonIndexed(),pos=geo.getAttribute('position');for(let i=0;i<pos.count;i+=3)tri([pos.getX(i),-pos.getY(i)],[pos.getX(i+1),-pos.getY(i+1)],[pos.getX(i+2),-pos.getY(i+2)]);geo.dispose();indexed.dispose();}
  const asphalt=m.asphalt.clone();asphalt.name='Vector GIS asphalt';asphalt.color.set(0xaeb8c2);asphalt.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat asphaltTone=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=vec3(asphaltTone*.9+.025)*vec3(.9,.96,1.);');};asphalt.customProgramCacheKey=()=> 'vector-asphalt-neutral-v1';asphalt.polygonOffset=true;asphalt.polygonOffsetFactor=-2;asphalt.polygonOffsetUnits=-2;
  const paint=new T.MeshBasicMaterial({color:0xffffff,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,side:T.DoubleSide});
  paint.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
float stripe(float d,float w){float physical=w;float aa=max(fwidth(d),.015);w=max(w,aa*.6);return (1.-smoothstep(w*.5-aa*.5,w*.5+aa*.5,abs(d)))*min(1.,physical/aa+.35);}
float arrow(float x,float s){float shaft=stripe(x,.26)*step(-1.4,s)*step(s,.3);float head=stripe(x,max(.01,1.6-s))*step(.3,s)*step(s,1.6);return max(shaft,head);}`);shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float side=vMapUv.x;float station=vMapUv.y;float halfWidth=vMapUv.z;float four=step(6.,halfWidth);float dash=step(mod(station,12.),3.);
float white=max(stripe(abs(side)-halfWidth,.16),mix(stripe(side,.14),stripe(abs(side)-3.4,.14),four)*dash);float yellow=stripe(abs(side)-.14,.11)*four;
float arrowS=(mod(station-35.+48.,96.)-48.)*(side<0.?1.:-1.);if(halfWidth>2.8){white=max(white,arrow(abs(side)-1.7,arrowS));if(four>.5)white=max(white,arrow(abs(side)-5.05,arrowS));}float coverage=max(white,yellow);if(coverage<.005)discard;diffuseColor.rgb=mix(vec3(.85,.84,.76),vec3(.92,.67,.17),yellow);diffuseColor.a=coverage;`);shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float roadHalf;varying vec3 vRoadPaint;');shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoadPaint=vec3(uv,roadHalf);');shader.fragmentShader='varying vec3 vRoadPaint;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replaceAll('vMapUv','vRoadPaint');};paint.transparent=true;paint.depthWrite=false;paint.customProgramCacheKey=()=> 'vector-road-paint-v1';
  for(const [line,half,lanes]of data.paths){const first=line[0],last=line.at(-1),span=Math.hypot(last[0]-first[0],last[1]-first[1])||1;let station=(first[0]*(last[0]-first[0])+first[1]*(last[1]-first[1]))/span;const width=half+.25;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.01)continue;const nx=-dz/length,nz=dx/length,steps=Math.ceil(length/24);for(let j=0;j<steps;j++){const t=j/steps,u=(j+1)/steps,points=[[a[0]+dx*t+nx*width,a[1]+dz*t+nz*width,width,station+t*length],[a[0]+dx*t-nx*width,a[1]+dz*t-nz*width,-width,station+t*length],[a[0]+dx*u+nx*width,a[1]+dz*u+nz*width,width,station+u*length],[a[0]+dx*u-nx*width,a[1]+dz*u-nz*width,-width,station+u*length]],key=Math.floor(a[0]/2000)+','+Math.floor(a[1]/2000);if(!paintBins.has(key))paintBins.set(key,{positions:[],uv:[],half:[]});const bin=paintBins.get(key);for(const k of[0,2,1,1,2,3]){const p=points[k];bin.positions.push(p[0],(city.ground(p[0],p[1])||0)+lift+.065,p[1]);bin.uv.push(p[2],p[3]);bin.half.push(half);}}station+=length;}}
  for(const [bins,material,name]of [[baseBins,asphalt,'Exact GIS road surface'],[paintBins,paint,'Permanent vector lane markings']])for(const bin of bins.values()){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(bin.positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(bin.uv,2));if(bin.half)geo.setAttribute('roadHalf',new T.Float32BufferAttribute(bin.half,1));geo.computeVertexNormals();geo.computeBoundingSphere();const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.receiveShadow=material===asphalt;mesh.renderOrder=material===paint?3:1;root.add(mesh);}
  root.userData.vectorRoads=true;
 }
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
