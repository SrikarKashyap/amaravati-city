import * as T from 'three';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';

const WIND=new T.Vector2(.88,.47).normalize(),TAU=Math.PI*2;
export function flightAt(seconds,route={}){const {period=210,duration=185,offset=88,x=-16919,z=-3715,dx=7000,dz=1000,altitude=480}=route,phase=(seconds+offset)%period,t=phase/duration;return {visible:phase<duration,t,x:x+t*dx,z:z+t*dz,y:altitude+Math.sin(t*Math.PI)*70};}

export function buildSkyLife(scene,city,urban,architecture,data,{mobile=false}={}){
 const root=new T.Group();root.name='Birds, kites and occasional aircraft';scene.add(root);
 const shade={value:0},clock={value:0},patched=new WeakSet(),dummy=new T.Object3D();let enabled=true,elapsed=0;
 const assembly=data.sites.find(s=>s.id==='agc-e-01b')?.world||[-12500,-1000];
 const centres=[[assembly[0]+550,assembly[1]+650],assembly,...data.districts.map(d=>[d.e,d.s])],parks=[];
 const interior=p=>{const b=p.bounds,x=(b[0]+b[2])/2,z=(b[1]+b[3])/2;return urban.greenAt(x,z)&&!urban.blocked(x,z)?[x,z]:null;};
 const parkCandidates=urban.greens.map(interior).filter(Boolean);
 for(const centre of centres){let best=null,bestD=Infinity;for(const at of parkCandidates){const distance=Math.hypot(at[0]-centre[0],at[1]-centre[1]);if(distance<bestD&&parks.every(q=>Math.hypot(at[0]-q[0],at[1]-q[1])>180)){best=at;bestD=distance;}}if(best&&bestD<3500)parks.push(best);}
 // Cover the full mapped green network, with extra anchors around each district.
 for(const centre of data.districts.map(d=>[d.e,d.s]))for(const delta of [[-700,-500],[700,500],[500,-700]]){const c=[centre[0]+delta[0],centre[1]+delta[1]];let best=null,bestD=1800;for(const at of parkCandidates){const distance=Math.hypot(at[0]-c[0],at[1]-c[1]);if(distance<bestD&&parks.every(q=>Math.hypot(at[0]-q[0],at[1]-q[1])>650)){best=at;bestD=distance;}}if(best)parks.push(best);}
 for(const at of parkCandidates)if(parks.every(q=>Math.hypot(at[0]-q[0],at[1]-q[1])>1100))parks.push(at);
 if(!parks.length)parks.push([assembly[0]-550,assembly[1]+500]);

 // One instanced flock mesh: swept wings deform independently of body and tail.
 const vertices=[0,0,-.58,-.13,-.05,.32,.13,-.05,.32,0,0,-.25,-.84,.06,.14,-.22,-.02,.4,0,0,-.25,.22,-.02,.4,.84,.06,.14,0,0,.25,-.22,0,.64,.22,0,.64];
 const birdGeo=new T.BufferGeometry();birdGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));birdGeo.setAttribute('birdWing',new T.Float32BufferAttribute([0,0,0,0,-1,-.15,0,.15,1,0,0,0],1));birdGeo.computeVertexNormals();
 const perFlock=4,flocks=parks.map(([x,z],i)=>{const radius=70+i%3*25;let y=(city.ground(x,z)||0)+48+i%3*17;for(const b of urban.buildings)if(Math.hypot(b.x-x,b.z-z)<radius+Math.max(b.w,b.d))y=Math.max(y,b.y+b.height+18);for(const r of architecture.models)if(!r.unlocated&&Math.hypot(r.group.position.x-x,r.group.position.z-z)<radius+(r.radius||100))y=Math.max(y,r.group.position.y+r.height+25);return{x,z,y:Math.max(y,115+i%3*25),radius};}).flatMap((f,i)=>[f,{...f,x:f.x+120,z:f.z-100,y:Math.max(f.y+90,600+i%3*45),radius:f.radius+35}]);
 const phases=Float32Array.from({length:flocks.length*perFlock},(_,i)=>i*1.73);birdGeo.setAttribute('birdPhase',new T.InstancedBufferAttribute(phases,1));
 const birdMat=new T.MeshBasicMaterial({color:0x344247,side:T.DoubleSide});birdMat.onBeforeCompile=s=>{s.uniforms.skyTime=clock;s.vertexShader='uniform float skyTime;attribute float birdPhase;attribute float birdWing;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat flap=sin(skyTime*(5.1+sin(birdPhase)*.8)+birdPhase);transformed.y+=abs(birdWing)*flap*.32;transformed.z+=abs(birdWing)*flap*.08;');};birdMat.customProgramCacheKey=()=> 'sky-bird-wings-v1';
 const birds=new T.InstancedMesh(birdGeo,birdMat,phases.length);birds.name='Small flocks over parkland';birds.frustumCulled=false;root.add(birds);dummy.scale.setScalar(0);dummy.updateMatrix();for(let i=0;i<birds.count;i++)birds.setMatrixAt(i,dummy.matrix);

 // Folded paper diamonds, flexible tails and separate, lightly drawn tether strings.
 const kiteRecords=[],kitePalette=[0xf04925,0xf2bc25,0x13aabd,0xc748a2];
 for(let i=0;i<parks.length;i++){
  const[x,z]=parks[i],y=city.ground(x,z)||0,group=new T.Group();group.name='Wind-driven park kite';root.add(group);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,1.6,0,-1.05,0,0,0,-1.2,0,1.05,0,0,0,.1,.23],3));geo.setIndex([0,1,4,1,2,4,2,3,4,3,0,4]);geo.computeVertexNormals();
  const kite=new T.Mesh(geo,new T.MeshStandardMaterial({color:kitePalette[i%4],emissive:kitePalette[i%4],emissiveIntensity:.18,roughness:.9,side:T.DoubleSide}));group.add(kite);group.scale.setScalar(2.6);
  const tailGeo=new T.BufferGeometry();tailGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(18*2*3),3));const indices=[];for(let j=0;j<17;j++)indices.push(j*2,j*2+1,j*2+2,j*2+1,j*2+3,j*2+2);tailGeo.setIndex(indices);const tail=new T.Mesh(tailGeo,new T.MeshBasicMaterial({color:kitePalette[(i+1)%4],side:T.DoubleSide}));group.add(tail);
  kiteRecords.push({x,z,y,group,tailGeo,phase:i*2.41,height:Math.max(100+i%4*18,...urban.buildings.filter(b=>Math.hypot(b.x-x,b.z-z)<65+Math.max(b.w,b.d)/2).map(b=>b.height+12))});
 }
 const stringGeo=new T.BufferGeometry(),stringPositions=new Float32Array(kiteRecords.length*18*2*3);stringGeo.setAttribute('position',new T.BufferAttribute(stringPositions,3));const strings=new T.LineSegments(stringGeo,new T.LineBasicMaterial({color:0xc5c8b9,transparent:true,opacity:.42,depthWrite:false}));strings.frustumCulled=false;root.add(strings);

 // A compact, unbranded airliner. Its route is fixed in the world, never attached to the camera.
 const planeParts=[];const part=(g,c)=>{const p=g.index?g.toNonIndexed():g;if(!p.hasAttribute('uv'))p.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(p.getAttribute('position').count*2),2));const colors=new Float32Array(p.getAttribute('position').count*3),color=new T.Color(c);for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);p.setAttribute('color',new T.BufferAttribute(colors,3));planeParts.push(p);};
 const fuselage=new T.LatheGeometry([[0,-20],[.9,-19],[1.7,-17],[2.05,-14],[2.05,10],[1.6,14],[.8,18],[.08,20]].map(([r,z])=>new T.Vector2(r,z)),16);fuselage.rotateX(Math.PI/2);part(fuselage,0xdce1dc);const cockpit=new T.BoxGeometry(2.25,.55,1.6);cockpit.translate(0,1.3,-17);part(cockpit,0x263b43);for(const side of[-1,1])for(let z=-12;z<10;z+=1.3){const pane=new T.PlaneGeometry(.55,.65);pane.rotateY(side*Math.PI/2);pane.translate(side*2.035,.42,z);part(pane,0x293f48);}
 const wing=new T.BufferGeometry();wing.setAttribute('position',new T.Float32BufferAttribute([0,0,-4,-18,-.25,8,-16,-.25,10,0,0,5,0,0,-4,0,0,5,16,-.25,10,18,-.25,8],3));wing.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);wing.computeVertexNormals();part(wing,0xb7c2c3);
 const fin=new T.BufferGeometry();fin.setAttribute('position',new T.Float32BufferAttribute([0,1,10,0,8,16,0,1,18,-7,0,14,0,0,10,7,0,14,0,0,18],3));fin.setIndex([0,1,2,3,4,6,4,5,6]);fin.computeVertexNormals();part(fin,0x667e87);
 for(const x of[-6,6]){const engine=new T.CylinderGeometry(1.1,1.25,4.5,8);engine.rotateX(Math.PI/2);engine.translate(x,-1.5,4);part(engine,0x88989d);const fan=new T.CircleGeometry(1.04,10);fan.rotateY(Math.PI);fan.translate(x,-1.5,1.72);part(fan,0x24343b);}
 const plane=new T.Mesh(mergeGeometries(planeParts),new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.16,side:T.DoubleSide}));planeParts.forEach(g=>g.dispose());plane.name='Distant airliner';plane.rotation.y=-Math.atan2(7000,-1000);plane.scale.setScalar(2.2);root.add(plane);
 const lightsGeo=new T.BufferGeometry();lightsGeo.setAttribute('position',new T.Float32BufferAttribute([-18,0,9,18,0,9,0,2,-17],3));lightsGeo.setAttribute('color',new T.Float32BufferAttribute([.8,.08,.04,.08,.7,.25,.9,.9,.85],3));const lights=new T.Points(lightsGeo,new T.PointsMaterial({size:2.6,sizeAttenuation:false,vertexColors:true,transparent:true,depthWrite:false,opacity:.85,toneMapped:false}));plane.add(lights);lightsGeo.setAttribute('skyStrobe',new T.Float32BufferAttribute([0,0,1],1));lights.material.onBeforeCompile=s=>{s.uniforms.skyTime=clock;s.vertexShader='attribute float skyStrobe;varying float vSkyStrobe;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSkyStrobe=skyStrobe;');s.fragmentShader='uniform float skyTime;varying float vSkyStrobe;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=mix(1.,step(.55,sin(skyTime*5.4)),vSkyStrobe)*(1.-smoothstep(.1,.5,length(gl_PointCoord-vec2(.5))));');};lights.material.customProgramCacheKey=()=> 'distant-aircraft-nav-v1';
 const trailGeo=new T.BufferGeometry(),trailPositions=new Float32Array(2*22*3);trailGeo.setAttribute('position',new T.BufferAttribute(trailPositions,3));const trail=new T.LineSegments(trailGeo,new T.LineBasicMaterial({color:0xe0e4e3,transparent:true,opacity:.28,depthWrite:false,fog:true}));trail.frustumCulled=false;root.add(trail);


 // Shared aircraft geometry and lighting, on staggered, world-fixed paths through all districts.
 const routes=[null,...data.districts.map((d,i)=>{const directions=[[7000,1800],[-6000,3500],[1800,-7000]], [dx,dz]=directions[i%3],offset=70+i*7%65;return {x:d.e-dx*offset/205,z:d.s-dz*offset/205,dx,dz,altitude:520+i%3*110,offset,period:230+i%3*19,duration:205};})];
 const fleet=routes.map((route,i)=>{const aircraft=i?plane.clone():plane,contrail=i?trail.clone():trail;if(i){aircraft.name='Distant airliner '+i;root.add(aircraft);contrail.geometry=trailGeo.clone();root.add(contrail);}aircraft.userData.skyAircraft=true;const positions=contrail.geometry.getAttribute('position').array;return {plane:aircraft,lights:aircraft.children[0],trail:contrail,positions,route};});
 const screenPoint=new T.Vector3(),flockActive=new Set();
 const inView=(x,y,z,margin=1.12)=>{screenPoint.set(x,y,z).project(cameraForView);return screenPoint.z>0&&screenPoint.z<1&&Math.abs(screenPoint.x)<margin&&Math.abs(screenPoint.y)<margin;};let cameraForView;

 function applyCloudShade(object){object.traverse(o=>{if(!o.isMesh)return;for(const material of Array.isArray(o.material)?o.material:[o.material]){if(!material||patched.has(material)||(!material.isMeshStandardMaterial&&!material.isMeshPhysicalMaterial)||o.userData.skyAircraft||kiteRecords.some(k=>k.group.children.includes(o)))continue;patched.add(material);const prior=material.onBeforeCompile,key=material.customProgramCacheKey();material.onBeforeCompile=s=>{prior.call(material,s);s.uniforms.skyShade=shade;s.uniforms.skyCloudTime=clock;s.vertexShader='varying vec2 skyCloudXZ;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 cloudPoint=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 cloudPoint=instanceMatrix*cloudPoint;
 #endif
 skyCloudXZ=(modelMatrix*cloudPoint).xz;`);s.fragmentShader='uniform float skyShade;uniform float skyCloudTime;varying vec2 skyCloudXZ;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`if(skyShade>.001){vec2 cp=(skyCloudXZ-vec2(${WIND.x.toFixed(4)},${WIND.y.toFixed(4)})*skyCloudTime*3.)*.0015;float clouds=sin(cp.x+sin(cp.y*.73))*sin(cp.y*.87-cp.x*.26);outgoingLight*=1.-skyShade*smoothstep(.10,.65,clouds);}
 #include <opaque_fragment>`);};material.customProgramCacheKey=()=>key+'-moving-cloud-shade-v1';material.needsUpdate=true;}});}
 function update(dt,camera,day){
  if(!enabled)return;elapsed+=Math.min(Math.max(dt,0),.05);clock.value=elapsed;cameraForView=camera;const daylight=1-T.MathUtils.smoothstep(day,18.1,19.3);shade.value=.13*daylight;
  const birdPhase=(elapsed+8)%90,birdPresence=T.MathUtils.smoothstep(birdPhase,0,5)*(1-T.MathUtils.smoothstep(birdPhase,32,39));birds.visible=daylight>.02&&birdPresence>.01;let index=0,visibleBirds=0;
  const nearbyFlocks=new Set(flocks.map((f,i)=>({i,d:Math.hypot(camera.position.x-f.x,camera.position.z-f.z),seen:inView(f.x,f.y,f.z,.82)})).filter(f=>f.d<(mobile?8500:10500)).sort((a,b)=>Number(b.seen)-Number(a.seen)||a.d-b.d).slice(0,1).map(f=>f.i));
  for(let f=0;f<flocks.length;f++){const home=flocks[f],distance=Math.hypot(camera.position.x-home.x,camera.position.z-home.z),fade=nearbyFlocks.has(f)?birdPresence*(1-T.MathUtils.smoothstep(distance,mobile?5000:6500,mobile?8500:10500)):0;if(fade===0&&!flockActive.has(f)){index+=perFlock;continue;}if(fade>0)flockActive.add(f);else flockActive.delete(f);for(let j=0;j<perFlock;j++){
   const a=elapsed*(.075+f%3*.012)+f*1.3,offset=(j-(perFlock-1)/2),r=home.radius+Math.abs(offset)*3;dummy.position.set(home.x+Math.cos(a)*r+offset*5.2+Math.sin(j*2.4)*9,home.y+Math.sin(a*.8+j*1.7)*7+Math.abs(offset)*.5,home.z+Math.sin(a)*r+Math.sin(j*3.7)*12);dummy.rotation.set(Math.sin(a+j*.2)*.035,Math.PI-a,Math.sin(a+.6)*.12);const birdDistance=camera.position.distanceTo(dummy.position),pixelMetres=2*Math.tan(camera.fov*Math.PI/360)*birdDistance/(globalThis.innerHeight||844);const birdVisible=j<2+f%3;dummy.scale.setScalar((birdVisible?fade:0)*Math.max(1,Math.min(4,pixelMetres*2.5/1.68))*(1+j%3*.06));dummy.updateMatrix();birds.setMatrixAt(index++,dummy.matrix);if(birdVisible&&fade>.1)visibleBirds++;}}
  birds.instanceMatrix.needsUpdate=true;
  let stringAt=0,activeKites=0;
  const nearest=kiteRecords.map((k,i)=>({i,d:Math.hypot(k.x-camera.position.x,k.z-camera.position.z),seen:inView(k.x,k.y+k.height,k.z,.82)})).filter(k=>k.d<(mobile?6500:9000)).sort((a,b)=>Number(b.seen)-Number(a.seen)||a.d-b.d).slice(0,1);const active=new Set(nearest.map(k=>k.i));
  for(let i=0;i<kiteRecords.length;i++){const k=kiteRecords[i];k.group.visible=active.has(i)&&daylight>.1;if(!k.group.visible)continue;activeKites++;const sway=Math.sin(elapsed*.38+k.phase),gust=Math.sin(elapsed*.81+k.phase)*.55;
   k.group.position.set(k.x+WIND.x*(17+sway*3)+Math.cos(k.phase)*3,k.y+k.height+sway*2.2+gust,k.z+WIND.y*(17+sway*3)+Math.sin(elapsed*.29+k.phase)*3);const kiteDistance=camera.position.distanceTo(k.group.position),pixelMetres=2*Math.tan(camera.fov*Math.PI/360)*kiteDistance/(globalThis.innerHeight||844);k.group.scale.setScalar(Math.max(2.6,Math.min(12,pixelMetres*16/2.1)));k.group.rotation.set(.25+gust*.09,Math.atan2(WIND.x,WIND.y)+sway*.08,sway*.12);const p=k.tailGeo.getAttribute('position');for(let j=0;j<18;j++){const t=j/17;for(let side=0;side<2;side++)p.setXYZ(j*2+side,Math.sin(elapsed*2.3-t*8+k.phase)*t*.35+(side?1:-1)*(.10-t*.055),-1.2-t*5.2,Math.cos(elapsed*1.7-t*6+k.phase)*t*.22);}p.needsUpdate=true;
   const end=k.group.position,anchor=new T.Vector3(k.x,k.y+1.35,k.z);for(let j=0;j<18;j++)for(const t of[j/18,(j+1)/18]){const q=anchor.clone().lerp(end,t);q.y-=Math.sin(t*Math.PI)*2.2;stringPositions[stringAt++]=q.x;stringPositions[stringAt++]=q.y;stringPositions[stringAt++]=q.z;}
  }
  stringGeo.setDrawRange(0,stringAt/3);stringGeo.getAttribute('position').needsUpdate=true;
  const nearby=fleet.map((record,i)=>{const flight=flightAt(elapsed,record.route||undefined);return {record,flight,i,d:Math.hypot(flight.x-camera.position.x,flight.z-camera.position.z),seen:inView(flight.x,flight.y,flight.z)};}).filter(f=>f.flight.visible&&f.d<(mobile?7500:10500)).sort((a,b)=>Number(b.seen)-Number(a.seen)||a.d-b.d).slice(0,mobile?4:6),activeFlights=new Set(nearby.map(f=>f.i));let aircraftCount=0;
  for(let i=0;i<fleet.length;i++){const {plane,lights,trail,positions,route}=fleet[i],flight=flightAt(elapsed,route||undefined);plane.visible=activeFlights.has(i);plane.position.set(flight.x,flight.y,flight.z);lights.visible=day>17.2;const dx=route?.dx||7000,dz=route?.dz||1000,len=Math.hypot(dx,dz);plane.rotation.y=-Math.atan2(dx,-dz);if(plane.visible)aircraftCount++;
   trail.visible=plane.visible&&day<19&&!mobile;if(trail.visible){let at=0;for(const side of[-1,1])for(let j=0;j<11;j++)for(const t of[j/11,(j+1)/11]){positions[at++]=flight.x-dx/len*(100+t*1550)-dz/len*side*9;positions[at++]=flight.y;positions[at++]=flight.z-dz/len*(100+t*1550)+dx/len*side*9;}trail.geometry.getAttribute('position').needsUpdate=true;}
  }
  return {birds:birds.visible?visibleBirds:0,kites:activeKites,aircraft:aircraftCount};
 }
 return {root,parks,flocks,fleet,shade,applyCloudShade,update,setEnabled(value){enabled=Boolean(value);root.visible=enabled;if(!enabled)shade.value=0;},get enabled(){return enabled;}};
}
