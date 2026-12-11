import * as T from 'three';
import {referenceTowerParts} from './reference-towers.js';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';
import {MeshoptDecoder} from 'three/addons/meshopt_decoder.module.js';
const unpackMillimetres=buffer=>{const src=new Int32Array(buffer),out=new Float32Array(src.length);for(let i=0;i<src.length;i++)out[i]=src[i]/1000;return out;};
export async function unpackUrbanWater(bytes){await MeshoptDecoder.ready;const n=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true),parts=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+n))),payload=bytes.subarray(4+n);return parts.map(p=>{const g=new T.BufferGeometry();for(const[name,a]of Object.entries(p.attributes)){const raw=new Uint8Array(a.count*a.size*4);MeshoptDecoder.decodeGltfBuffer(raw,a.count,a.size*4,payload.subarray(a.offset,a.offset+a.bytes),'ATTRIBUTES');g.setAttribute(name,new T.BufferAttribute(a.quantized?unpackMillimetres(raw.buffer):new Float32Array(raw.buffer),a.size));}if(p.index){const a=p.index,raw=new Uint8Array(a.count*4);MeshoptDecoder.decodeGltfBuffer(raw,a.count,4,payload.subarray(a.offset,a.offset+a.bytes),'TRIANGLES');g.setIndex(new T.BufferAttribute(new Uint32Array(raw.buffer),1));}g.boundingSphere=new T.Sphere(new T.Vector3(...p.sphere.slice(0,3)),p.sphere[3]);return g;});}
export function insideRing(x,z,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
export const insideParcel=(x,z,p)=>p.polygons.some(r=>insideRing(x,z,r[0])&&!r.slice(1).some(h=>insideRing(x,z,h)));
const bounds=p=>{const v=p.polygons.flat(2);return [Math.min(...v.map(p=>p[0])),Math.min(...v.map(p=>p[1])),Math.max(...v.map(p=>p[0])),Math.max(...v.map(p=>p[1]))];};
export function buildPlannedUrban(scene,city,architecture,m,data,{mobile=false,preparedWater=null}={}){
 const root=new T.Group();root.name='Planned urban districts · illustrative buildings on official zoning parcels';scene.add(root);
 let seed=33171;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const parcels=data.parcels.map(p=>({...p,bounds:p.bounds||bounds(p)})),greens=(data.greens||[]).map(p=>({...p,bounds:p.bounds||bounds(p)})),blues=(data.blue||[]).map(p=>({...p,bounds:p.bounds||bounds(p)})),roads=(data.roads||[]).map(p=>({...p,bounds:p.bounds||bounds(p)})),buildings=[],blocks=[],bins=new Map(),dummy=new T.Object3D(),occupied=new Set(),roadParts=[];
 const blueIndex=indexPolygons(blues),roadIndex=indexPolygons(roads);
 const placementBins=new Map();const neighbours=(x,z)=>{const out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)out.push(...(placementBins.get((Math.floor(x/100)+i)+':'+(Math.floor(z/100)+j))||[]));return out;};
 const near=(x,z,b,pad=0)=>Math.abs(x-b.x)<b.w/2+pad&&Math.abs(z-b.z)<b.d/2+pad;
 const known=(x,z,w,d)=>waterAt(x,z)||onRoad(x,z)||(architecture.publicSpaces||[]).some(p=>Math.abs(x-p.x)<(p.w+w)/2+2&&Math.abs(z-p.z)<(p.d+d)/2+2)||architecture.colliders.some(b=>Math.abs(x-b.x)<(b.w+w)/2+7&&Math.abs(z-b.z)<(b.d+d)/2+7)||architecture.models.some(r=>r.water&&Math.hypot(x-r.water.x,z-r.water.z)<r.water.r+Math.max(w,d));
 const pointKey=(x,z)=>Math.floor(x/12)+':'+Math.floor(z/12);
 function existing(x,z,w,d){const t=city.loaded.get(city.key(x,z))?.meta;if(!t)return false;return t.boxes.some((b,i)=>{if(city.omitBuilding?.('',i,t.x+b[0],t.z+b[2]))return false;return Math.abs(x-t.x-b[0])<(w+b[3])/2+4&&Math.abs(z-t.z-b[2])<(d+b[5])/2+4;});}
 const priority={villas:0,housing:1,'mixed-use':2,offices:2,commercial:2,institutional:3,special:4,government:5};parcels.sort((a,b)=>priority[a.kind]-priority[b.kind]);
 if(data.layout){buildings.push(...data.layout.buildings);blocks.push(...data.layout.blocks);}
 else for(const p of parcels){if(['government','special'].includes(p.kind))continue;const [x0,z0,x1,z1]=p.bounds,spanX=x1-x0,spanZ=z1-z0;if(spanX<9||spanZ<12)continue;
  const villa=p.kind==='villas',housing=p.kind==='housing',institution=p.kind==='institutional',step=p.regional?(villa?48:housing?88:institution?115:98):villa?35:housing?59:institution?82:67;
  const inset=Math.min(spanX,spanZ)<32?2:7,nx=Math.max(1,Math.floor((spanX-inset*2)/step)),nz=Math.max(1,Math.floor((spanZ-inset*2)/step)),sx=(spanX-inset*2)/nx,sz=(spanZ-inset*2)/nz;let count=0;
  for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
   const x=x0+inset+(ix+.5)*sx,z=z0+inset+(iz+.5)*sz,w=Math.min(sx-(inset===2?1:12),villa?20:housing?29:institution?48:36),d=Math.min(sz-(inset===2?2:12),villa?22:housing?35:institution?44:38);if(w<4.5||d<6)continue;
   if(![[x,z],[x-w/2-.7,z-d/2-.7],[x+w/2+.7,z-d/2-.7],[x-w/2-.7,z+d/2+.7],[x+w/2+.7,z+d/2+.7]].every(([x,z])=>insideParcel(x,z,p)))continue;
   if(known(x,z,w,d)||existing(x,z,w,d))continue;
   if(neighbours(x,z).some(b=>Math.abs(x-b.x)<(w+b.w)/2+1.8&&Math.abs(z-b.z)<(d+b.d)/2+1.8))continue;
   const kind=villa?'villas':housing?'housing':institution?'institutional':p.kind==='offices'?'offices':p.kind==='commercial'?'commercial':random()<.38?'offices':'commercial';
   const variant=Math.floor(random()*3),floors=villa?2:housing?(w<18?3+variant:7+variant*3):institution?3+variant:kind==='offices'?10+variant*4:(w<18?3+variant:5+variant*3);
   const record={id:`${p.id}-${ix}-${iz}`,parcel:p.id,kind,x,z,w,d,height:floors*3.5,floors,regional:!!p.regional,y:city.ground(x,z)||0,variant};buildings.push(record);const pk=Math.floor(x/100)+':'+Math.floor(z/100);if(!placementBins.has(pk))placementBins.set(pk,[]);placementBins.get(pk).push(record);count++;
   // Narrow internal drives and raised frontage walks stay within their official block.
   const roadZ=z+sz*.5-3;if(inset>2&&insideParcel(x-w/2,roadZ,p)&&insideParcel(x+w/2,roadZ,p)){const g=new T.PlaneGeometry(Math.min(sx,spanX-16),5.2);g.rotateX(-Math.PI/2);g.translate(x,(city.ground(x,roadZ)||0)+.08,roadZ);roadParts.push(g);}
  }
  if(count)blocks.push({id:p.id,kind:p.kind,count});
 }
 const facade=new T.MeshStandardMaterial({color:0xffffff,roughness:.74}),glass=new T.MeshStandardMaterial({color:0x53686a,metalness:.30,roughness:.29,envMapIntensity:.8}),roof=new T.MeshStandardMaterial({color:0x87765e,roughness:.86}),trim=new T.MeshStandardMaterial({color:0xc8bda7,roughness:.7});
 function prototype(kind,floors){const parts=[[],[],[],[]],W=30,D=34,H=floors*3.5;
  function box(i,x,y,z,w,h,d){const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);parts[i].push(g.toNonIndexed());}
  box(0,0,0,0,W,H,D);box(2,0,H,0,W+.8,.25,D+.8);
  for(const side of[-1,1]){box(3,0,H,side*D/2,W+1,.8,.2);box(3,side*W/2,H,0,.2,.8,D);}
  for(let f=0;f<floors;f++){const y=f*3.5+.8;for(const side of[-1,1]){
   box(1,0,y,side*(D/2+.03),W-3,2.0,.08);box(1,side*(W/2+.03),y,0,.08,2,D-3);
   box(3,0,f*3.5,side*(D/2+.18),W+.4,.18,.4);box(3,side*(W/2+.18),f*3.5,0,.4,.18,D+.4);
  }}
  for(let x=-12;x<=12;x+=4)for(const side of[-1,1])box(3,x,.5,side*(D/2+.10),.14,H-.7,.18);
  for(let z=-14;z<=14;z+=4)for(const side of[-1,1])box(3,side*(W/2+.10),.5,z,.18,H-.7,.14);
  if(kind==='housing'||kind==='villas'){for(let f=1;f<floors;f++)for(const side of[-1,1]){box(3,0,f*3.5,side*(D/2+1),W-5,.17,2);box(3,0,f*3.5+.2,side*(D/2+1.8),W-5,.85,.12);}}
  if(kind==='commercial'||kind==='offices'){box(3,0,3.3,D/2+2,W+2,.22,4.4);for(let x=-12;x<=12;x+=6)box(3,x,0,D/2+1,.35,3.3,.35);box(1,0,.4,D/2+.09,W-2,2.6,.1);}
  // Entrance recess, planted balcony edges and roof service/solar structures.
  box(1,0,.1,D/2+.12,4.2,3,.15);box(3,0,3.15,D/2+1.2,5.5,.18,2.5);
  if(kind==='offices')for(const side of[-1,1])for(let x=-12;x<=12;x+=3)box(3,x,3.5,side*(D/2+.7),.2,H-3.5,1.4);
  for(let x=-9;x<=9;x+=6){box(1,x,H+.6,-6,4.5,.15,6);box(3,x,H+.25,-6,.15,.4,5);}
  box(0,0,H+.25,0,7,2.1,8);box(2,-8,H+.25,5,5,1.2,4);box(2,8,H+.25,-6,5,1.2,4);
  return parts.map((g,i)=>({geometry:mergeGeometries(g),material:[facade,glass,roof,trim][i]}));
 }
 function mobileAerialPrototype(kind,style=-1){
  const parts=[],height=style>=6?160:28,maxHeight=Math.max(...buildings.filter(b=>b.kind===kind).map(b=>b.height||b.floors*3.5),28);
  const block=(x,z,w,d,bottom,top,finish=0)=>{const y0=bottom[0]+height*bottom[1],y1=top[0]+height*top[1],g=new T.BoxGeometry(w,y1-y0,d);g.translate(x,(y0+y1)/2,z);const p=g.getAttribute('position'),anchors=[];for(let i=0;i<p.count;i++)anchors.push(...(p.getY(i)>(y0+y1)/2?top:bottom));g.setAttribute('urbanAnchor',new T.Float32BufferAttribute(anchors,2));g.setAttribute('urbanFinish',new T.Float32BufferAttribute(new Float32Array(p.count).fill(finish),1));parts.push(g);};
  const prism=(w,d,bottom,slant=0,round=false)=>{const outline=round?Array.from({length:20},(_,i)=>[Math.cos(i/20*Math.PI*2)*w/2,Math.sin(i/20*Math.PI*2)*d/2]):[[-w/2+3,-d/2],[w/2-3,-d/2],[w/2,-d/2+3],[w/2,d/2-3],[w/2-3,d/2],[-w/2+3,d/2],[-w/2,d/2-3],[-w/2,-d/2+3]],g=new T.ExtrudeGeometry(new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z))),{depth:1,bevelEnabled:false,curveSegments:1,steps:1});g.rotateX(-Math.PI/2);const p=g.getAttribute('position'),anchors=[];for(let i=0;i<p.count;i++){const top=p.getY(i)>.5,a=top?[-slant*(p.getX(i)/w+.5),1]:[bottom,0];anchors.push(...a);p.setY(i,a[0]+height*a[1]);}g.setAttribute('urbanAnchor',new T.Float32BufferAttribute(anchors,2));g.setAttribute('urbanFinish',new T.Float32BufferAttribute(new Float32Array(p.count),1));g.computeVertexNormals();parts.push(g);};
  if(style>=6){
   if(style<=10||(style>=13&&style<=16)){
    block(0,0,30,34,[0,0],[14,0]);parts.push(...referenceTowerParts(style,block));
    block(-11,-9,5,9,[14,0],[14.4,0],2);block(11,8,5,10,[14,0],[14.4,0],2);
   }else{
    let roofAreas=[];
    if(style===11||style===12){
     block(-11,0,8,34,[0,0],[0,1]);block(11,0,8,34,[0,0],[0,style===12?.78:1]);block(0,-13,14,8,[0,0],[0,1]);if(style===11)block(0,13,14,8,[0,0],[0,.85]);
     for(const x of[-15,-7,7,15])block(x,0,.18,34,[0,0],[.35,1],1);
     roofAreas=[[-11,-4,1],[11,4,style===12?.78:1],[0,-13,1]];
    }else if(style===17){
     block(-11,0,8,34,[0,0],[0,1]);block(4,-12,22,10,[0,0],[0,.8]);block(8,9,12,14,[0,0],[0,.5]);block(0,5,8,5,[4,0],[4.25,0],1);
     roofAreas=[[-11,0,1],[4,-12,.8],[8,9,.5]];
    }else if(style===18){
     block(-9,-2,10,30,[0,0],[0,1]);block(9,2,10,30,[0,0],[0,.8]);block(0,-12,8,8,[0,0],[0,.35]);
     roofAreas=[[-9,-2,1],[9,2,.8]];
    }else{
     block(0,-3,28,26,[0,0],[0,.65]);block(-3,-7,18,18,[0,.65],[0,1]);block(7,11,12,9,[0,0],[0,.4]);block(9,-3,7,14,[0,.65],[.3,.65],2);
     roofAreas=[[-3,-7,1],[7,11,.4]];
    }
    for(const[x,z,t]of roofAreas){block(x,z,3,4,[.15,t],[.35,t],4);block(x-2.7,z+1,1.3,1.8,[0,t],[1.2,t],3);}

   }
  }
  else if(style>=0){
   block(0,0,30,34,[0,0],[5,0]);
   if(style===0){block(0,0,26,29,[5,0],[0,.62]);block(-3,0,20,23,[0,.62],[0,.88]);block(-5,0,15,18,[0,.88],[0,1]);}
   else if(style===1){block(-7,-3,11,24,[5,0],[0,1]);block(7,4,11,23,[5,0],[0,.76]);block(-7,-3,12,25,[0,1],[1,1]);}
   else if(style===2){block(0,0,27,30,[5,0],[0,.42]);block(0,-4,27,22,[0,.42],[0,.68]);block(0,-8,25,14,[0,.68],[0,1]);}
   else if(style===3){block(-10,0,8,30,[5,0],[0,1]);block(10,0,8,30,[5,0],[0,.82]);block(0,-11,12,8,[5,0],[0,.82]);block(0,11,12,8,[5,0],[0,.55]);}
   else if(style===4){block(-5,0,13,28,[5,0],[0,1]);block(7,4,10,20,[5,0],[0,.58]);block(-5,0,15,30,[0,.94],[0,.97]);}
   else{block(0,0,24,27,[5,0],[0,.8]);block(0,0,19,22,[0,.8],[0,.94]);block(0,0,12,16,[0,.94],[0,1]);}
  }
  else if(kind==='offices'){block(0,0,30,34,[0,0],[7,0]);block(0,0,26,29,[7,0],[-5,1]);block(2,0,18,24,[-5,1],[0,1]);}
  else if(kind==='institutional'){block(-10,0,10,34,[0,0],[0,1]);block(5,-12,20,10,[0,0],[0,1]);block(5,12,20,10,[0,0],[0,1]);}
  else if(kind==='villas'){block(0,0,30,34,[0,0],[0,1]);block(0,0,30,34,[0,1],[.4,1]);block(-8,0,10,12,[.4,1],[1.9,1]);}
  else{block(0,0,30,34,[0,0],[0,1]);block(0,0,31,35,[0,1],[.5,1]);}
  const ready=parts.map(p=>p.index?p.toNonIndexed():p),g=mergeGeometries(ready);for(const p of new Set([...parts,...ready]))p.dispose();g.boundingBox=new T.Box3(new T.Vector3(-16,0,-18),new T.Vector3(16,maxHeight+10,18));g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());return g;
 }
 const palettes=[0xd1c7b4,0xc9b8a5,0xe0dbcc,0xbfbfb0,0xb99d85,0xcec7bb,0xdbc8ac,0xb7bbb6];
 const skylinePalettes=[0xcfc6ae,0xdedfd7,0x97816b,0x465154,0xb98e70,0x718991,0x8b998a,0xc1ac88];
 const appearanceHash=b=>{let n=2166136261;for(let i=0;i<b.id.length;i++)n=Math.imul(n^b.id.charCodeAt(i),16777619);return n>>>0;};
 function aerialPrototype(kind,floors){const parts=[],H=floors*3.5;const block=(x,y,z,w,h,d)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);parts.push(g);};
 if(kind==='offices'){block(0,0,0,30,7,34);block(0,7,0,26,Math.max(1,H-12),29);block(2,H-5,0,18,5,24);}
 else if(kind==='institutional'){block(-10,0,0,10,H,34);block(5,0,-12,20,H,10);block(5,0,12,20,H,10);}
 else if(kind==='villas'){block(0,0,0,30,H,34);block(0,H,0,30,.4,34);block(-8,H+.4,0,10,1.5,12);}
 else{block(0,0,0,30,H,34);block(0,H,0,31,.5,35);if(floors>5)block(0,H+.5,0,12,2,14);}
 const geo=mergeGeometries(parts);parts.forEach(g=>g.dispose());return geo;}
 const farMaterial=facade.clone();farMaterial.envMap=m.glass?.envMap||null;farMaterial.envMapIntensity=.7;farMaterial.onBeforeCompile=shader=>{shader.uniforms.uDistrictRoof={value:m.asphalt.map};shader.vertexShader='attribute float urbanHeight;attribute float urbanStyle;attribute float urbanFinish;attribute float urbanMaterial;attribute float urbanRoof;attribute vec2 urbanAnchor;varying float vUrbanStyle;varying float vUrbanFinish;varying float vUrbanMaterial;varying float vUrbanRoof;varying float vUrbanH;varying vec2 vUrbanCurve;\nvarying vec3 vUrbanLocal;varying vec3 vUrbanN;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+'transformed.y=urbanAnchor.x+urbanHeight*urbanAnchor.y;vUrbanLocal=vec3(position.x*length(instanceMatrix[0].xyz),transformed.y,position.z*length(instanceMatrix[2].xyz));vUrbanStyle=urbanStyle;vUrbanFinish=urbanFinish;vUrbanMaterial=urbanMaterial;vUrbanRoof=urbanRoof;vUrbanH=urbanHeight;vUrbanCurve=position.xz/vec2(12.,14.);'+'vUrbanN=normal;');shader.fragmentShader='uniform sampler2D uDistrictRoof;\nfloat facadeLine(float p,float period,float width){float aa=max(fwidth(p),.001);float d=abs(mod(p+period*.5,period)-period*.5);float coverage=1.-smoothstep(width*.5-aa*.5,width*.5+aa*.5,d);return mix(coverage,clamp(width/period,0.,1.),smoothstep(period*.22,period*.65,aa)); }\nvarying float vUrbanFinish;varying float vUrbanMaterial;varying float vUrbanRoof;varying float vUrbanH;varying vec2 vUrbanCurve;varying float vUrbanStyle;varying vec3 vUrbanLocal;varying vec3 vUrbanN;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 if(vUrbanStyle>=7.){if(vUrbanFinish>4.5){if(length(vViewPosition)>220.)discard;diffuseColor.rgb=vec3(.55,.59,.56);}else if(vUrbanFinish>3.5)diffuseColor.rgb=vec3(.035,.065,.09);else if(vUrbanFinish>2.5)diffuseColor.rgb=vec3(.12,.135,.14);else if(vUrbanFinish>1.5)diffuseColor.rgb=vec3(.035,.08,.035);else if(vUrbanFinish>.5)diffuseColor.rgb=mix(vec3(.16,.18,.17),vec3(.28,.27,.23),step(3.5,vUrbanMaterial));else if(abs(vUrbanN.y)>.5&&vUrbanStyle>7.5){vec3 roof=vUrbanRoof<.5?vec3(.045,.052,.058):vUrbanRoof<1.5?vec3(.10,.115,.12):vUrbanRoof<2.5?vec3(.135,.123,.10):vec3(.065,.07,.065);float grain=clamp(texture2D(uDistrictRoof,vUrbanLocal.xz/3.).r*4.+.65,.65,1.4);float seam=facadeLine(vUrbanLocal.x+vUrbanLocal.z*.07,1.15,.035);diffuseColor.rgb=roof*grain*(1.-seam*.16);}else{float u=abs(vUrbanN.x)>.5?vUrbanLocal.z:vUrbanLocal.x;float horizontal=facadeLine(vUrbanLocal.y,3.5,.42);float vertical=facadeLine(u,2.1,.10);float pier=facadeLine(u,8.4,.32);float frame=max(horizontal*.85,max(vertical*.45,pier*.7));float shade=fract(sin(dot(floor(vec2(u/2.1,vUrbanLocal.y/3.5)),vec2(17.13,61.7)))*4365.43);float detail=1.-smoothstep(.35,1.,max(fwidth(u/2.1),fwidth(vUrbanLocal.y/3.5)));diffuseColor.rgb*=mix(1.,.85+shade*.3,detail);bool masonry=vUrbanMaterial<1.5||(vUrbanMaterial>3.5&&vUrbanMaterial<4.5)||vUrbanMaterial>6.5;
 if(masonry){float window=facadeLine(u-1.8,3.6,1.8)*facadeLine(vUrbanLocal.y-1.8,3.5,2.05);if(vUrbanStyle>11.5&&vUrbanStyle<13.5)window=facadeLine(vUrbanLocal.y-1.8,3.5,2.35)*(1.-facadeLine(u,12.,1.8));vec3 pane=vec3(.085,.145,.16);diffuseColor.rgb=mix(diffuseColor.rgb,pane,window*.82);}else diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+vec3(.12),frame);
 if(vUrbanStyle<8.5){float t=clamp((vUrbanLocal.y-14.)/max(vUrbanH-14.,1.),0.,1.);float u=vUrbanStyle<7.5?atan(vUrbanCurve.y,vUrbanCurve.x)*12./6.2831853:vUrbanLocal.x/24.;float turns=vUrbanStyle<7.5?4.58:4.;float grid=max(facadeLine(u+t*turns,1.,.025),facadeLine(u-t*turns,1.,.025));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.69,.67),grid);}

}}else if(abs(vUrbanN.y)<.5){float u=abs(vUrbanN.x)>.5?vUrbanLocal.z:vUrbanLocal.x;float px=mod(u+18.,4.),py=mod(vUrbanLocal.y,3.5);float pane=step(.6,px)*step(px,3.4)*step(.7,py)*step(py,2.8);float glazed=step(diffuseColor.r*1.04,diffuseColor.b);float frame=max(step(mod(u+18.,3.),.14),step(mod(vUrbanLocal.y,3.5),.14));diffuseColor.rgb*=mix(mix(1.,.40,pane),mix(.48,1.2,frame),glazed);if(vUrbanStyle>.5){float vertical=mod(vUrbanStyle,3.);float fin=1.-smoothstep(.08,.2,abs(mod(u+18.,vertical<.5?2.4:4.8)-.15));float band=1.-smoothstep(.07,.18,abs(mod(vUrbanLocal.y,vertical>1.5?7.:3.5)-.12));float frame=max(fin,band);vec3 glazing=mix(diffuseColor.rgb,vec3(.19,.29,.32),.42);diffuseColor.rgb=mix(glazing,diffuseColor.rgb*1.24,frame*.68);}}else if(vUrbanN.y>.5)diffuseColor.rgb*=vUrbanStyle>.5?vec3(.71,.73,.70):vec3(.66,.57,.46);`);shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(vUrbanStyle>=7.&&vUrbanFinish<.5&&abs(vUrbanN.y)<.5)roughnessFactor=(vUrbanMaterial>1.5&&vUrbanMaterial<3.5)||(vUrbanMaterial>4.5&&vUrbanMaterial<6.5)?.27:.72;');};farMaterial.customProgramCacheKey=()=> 'urban-reference-roof-materials-v9-'+mobile;
 for(const b of buildings){const key=b.kind+':'+(b.skyline?'sky'+b.skylineStyle:mobile?'all':b.floors)+':'+Math.floor(b.x/(mobile?2400:b.regional?1000:500))+':'+Math.floor(b.z/(mobile?2400:b.regional?1000:500));if(!bins.has(key))bins.set(key,[]);bins.get(key).push(b);}
 const prototypes=new Map(),farPrototypes=new Map(),detailBatches=[];for(const list of bins.values()){const first=list[0],key=first.kind+(first.skyline?'sky'+first.skylineStyle:mobile?'all':first.floors);if(!prototypes.has(key))prototypes.set(key,mobile||first.skyline?[]:prototype(first.kind,first.floors));if(!farPrototypes.has(key)){farPrototypes.set(key,mobileAerialPrototype(first.kind,first.skyline?first.skylineStyle:-1));}
 const detailed=[];for(const part of [...prototypes.get(key),{geometry:farPrototypes.get(key),material:farMaterial}]){const geometry=part.material===farMaterial?part.geometry.clone():part.geometry;if(part.material===farMaterial){geometry.setAttribute('urbanHeight',new T.InstancedBufferAttribute(new Float32Array(list.map(b=>b.height||b.floors*3.5)),1));geometry.setAttribute('urbanRoof',new T.InstancedBufferAttribute(new Float32Array(list.map(b=>appearanceHash(b)%4)),1));geometry.setAttribute('urbanMaterial',new T.InstancedBufferAttribute(new Float32Array(list.map(b=>b.skylineMaterial??0)),1));geometry.setAttribute('urbanStyle',new T.InstancedBufferAttribute(new Float32Array(list.map(b=>b.skyline?b.skylineStyle+1:0)),1));}const mesh=new T.InstancedMesh(geometry,part.material,list.length);for(let i=0;i<list.length;i++){const b=list[i];dummy.position.set(b.x,b.y,b.z);dummy.scale.set(b.w/30,1,b.d/34);dummy.rotation.set(0,0,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(part.material===facade||part.material===farMaterial)mesh.setColorAt(i,new T.Color(b.skyline?skylinePalettes[b.skylineMaterial??appearanceHash(b)%skylinePalettes.length]:palettes[appearanceHash(b)%palettes.length]));}mesh.castShadow=part.material!==farMaterial;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);if(part.material===farMaterial)detailBatches.push({detailed,far:mesh,x:list.reduce((a,b)=>a+b.x,0)/list.length,z:list.reduce((a,b)=>a+b.z,0)/list.length});else detailed.push(mesh);}}
 let lodX=Infinity,lodZ=Infinity,lodY=Infinity;function update(camera){if(Math.hypot(camera.position.x-lodX,camera.position.z-lodZ)<8&&Math.abs(camera.position.y-lodY)<5)return;lodX=camera.position.x;lodZ=camera.position.z;lodY=camera.position.y;for(const b of detailBatches){const close=b.detailed.length>0&&!mobile&&Math.hypot(camera.position.x-b.x,camera.position.z-b.z)<550&&camera.position.y<220;for(const m of b.detailed)m.visible=close;b.far.visible=!close;}}
 roadParts.forEach(g=>g.dispose());const rebuilt=(data.layout?.districtGrounds||[]);if(rebuilt.length){const previousOmit=city.omitBuilding;city.omitBuilding=(key,index,x,z)=>rebuilt.some(p=>x>=p.bounds[0]&&z>=p.bounds[1]&&x<=p.bounds[2]&&z<=p.bounds[3]&&insideParcel(x,z,p))||previousOmit?.(key,index,x,z);}
 const spatial=new Map();for(const b of buildings){const k=Math.floor(b.x/100)+':'+Math.floor(b.z/100);if(!spatial.has(k))spatial.set(k,[]);spatial.get(k).push(b);}
 function blocked(x,z,pad=.4){for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const b of spatial.get((Math.floor(x/100)+i)+':'+(Math.floor(z/100)+j))||[])if(near(x,z,b,pad)){const style=b.skylineStyle,dx=x-b.x,dz=z-b.z,court=([11,12,14].includes(style)&&Math.abs(dx)<b.w*.20-pad&&(style===12?dz>-b.d*.25+pad:Math.abs(dz)<b.d*.24-pad))||(style===17&&dx>-b.w*.15+pad&&dx<b.w*.15-pad&&dz>-b.d*.18+pad&&dz<0)||(style===18&&Math.abs(dx)<b.w*.1-pad&&dz>-b.d*.2+pad);if(!court)return true;}return waterAt(x,z)&&!onRoad(x,z);}
 function indexPolygons(items){const index=new Map();for(const p of items){for(let x=Math.floor(p.bounds[0]/200);x<=Math.floor(p.bounds[2]/200);x++)for(let z=Math.floor(p.bounds[1]/200);z<=Math.floor(p.bounds[3]/200);z++){const key=x+':'+z;if(!index.has(key))index.set(key,[]);index.get(key).push(p);}}return index;}
 const parcelIndex=indexPolygons(parcels.filter(p=>!['government','special'].includes(p.kind))),greenIndex=indexPolygons(greens);
 function contains(index,x,z){return (index.get(Math.floor(x/200)+':'+Math.floor(z/200))||[]).some(p=>x>=p.bounds[0]&&z>=p.bounds[1]&&x<=p.bounds[2]&&z<=p.bounds[3]&&insideParcel(x,z,p));}
 function waterAt(x,z){return contains(blueIndex,x,z);}function onRoad(x,z){return contains(roadIndex,x,z);}
 const developmentAt=(x,z)=>contains(parcelIndex,x,z),greenAt=(x,z)=>contains(greenIndex,x,z);
 // Official infrastructure footprints retain holes and measured geographic alignment.
 function surfaces(items,material,lift,name){const groups=new Map();for(const p of items)for(const poly of p.polygons){if(poly[0].length<4)continue;const shape=new T.Shape(poly[0].map(v=>new T.Vector2(v[0],-v[1])));for(const h of poly.slice(1))shape.holes.push(new T.Path(h.map(v=>new T.Vector2(v[0],-v[1]))));const base=new T.ShapeGeometry(shape);base.rotateX(-Math.PI/2);const flat=base.toNonIndexed(),src=flat.getAttribute('position'),vertices=[],uv=[];
 function triangle(a,b,c,depth=0){const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]),ab=dist(a,b),bc=dist(b,c),ca=dist(c,a);if(Math.max(ab,bc,ca)>(mobile?96:24)&&depth<18){if(ab>=bc&&ab>=ca){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];triangle(a,m,c,depth+1);triangle(m,b,c,depth+1);}else if(bc>=ca){const m=[(b[0]+c[0])/2,(b[1]+c[1])/2];triangle(a,b,m,depth+1);triangle(a,m,c,depth+1);}else{const m=[(c[0]+a[0])/2,(c[1]+a[1])/2];triangle(a,b,m,depth+1);triangle(m,b,c,depth+1);}return;}for(const[x,z]of[a,b,c]){vertices.push(x,(city.ground(x,z)||0)+lift+.18+(p.elevation||0),z);uv.push(x/5,z/5);}}
 for(let i=0;i<src.count;i+=3)triangle([src.getX(i),src.getZ(i)],[src.getX(i+1),src.getZ(i+1)],[src.getX(i+2),src.getZ(i+2)]);flat.dispose();base.dispose();const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();const key=Math.floor(p.bounds[0]/500)+':'+Math.floor(p.bounds[1]/500);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(geo);}for(const parts of groups.values()){const mesh=new T.Mesh(mergeGeometries(parts),material);mesh.name=name;mesh.receiveShadow=true;root.add(mesh);parts.forEach(p=>p.dispose());}}
 const plannedWater=m.water.clone();plannedWater.onBeforeCompile=m.water.onBeforeCompile;plannedWater.customProgramCacheKey=m.water.customProgramCacheKey;plannedWater.polygonOffset=true;plannedWater.polygonOffsetFactor=-2;plannedWater.polygonOffsetUnits=-2;if(preparedWater){for(const g of preparedWater){const mesh=new T.Mesh(g,plannedWater);mesh.name='Official planned water network';mesh.receiveShadow=true;root.add(mesh);}}else surfaces(blues,plannedWater,.06,'Official planned water network');
 if(data.layout?.districtGrounds?.length){const paving=m.stone.clone();paving.color.set(0x8c9288);paving.roughness=.94;paving.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat pavingTone=clamp(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))*4.,0.,1.);diffuseColor.rgb=vec3(.18,.19,.18)*(.88+pavingTone*.22);vec2 slab=vMapUv*2.;vec2 edge=min(fract(slab),1.-fract(slab));float aa=max(fwidth(slab.x),fwidth(slab.y));float joint=1.-smoothstep(.008,.008+aa,min(edge.x,edge.y));float tone=fract(sin(dot(floor(slab),vec2(12.9898,78.233)))*43758.5453);diffuseColor.rgb*=mix(.9+tone*.12,.48,joint*.45);');};paving.customProgramCacheKey=()=> 'neutral-district-paving-v3';surfaces(data.layout.districtGrounds,paving,.11,'District plazas and podium forecourts');}if(data.layout?.districtGardens?.length)surfaces(data.layout.districtGardens,m.grass,.19,'Planted courtyard gardens');
 return {root,update,surface:(x,z)=>onRoad(x,z)?(city.ground(x,z)||0)+.33:rebuilt.some(p=>x>=p.bounds[0]&&z>=p.bounds[1]&&x<=p.bounds[2]&&z<=p.bounds[3]&&insideParcel(x,z,p))?(city.ground(x,z)||0)+.29:undefined,buildings,blocks,parcels,greens,trafficLines:data.trafficLines||[],blocked,developmentAt,greenAt,waterAt,onRoad,roadSurfaceMode:'vector-geometry',roadCount:roads.length,waterCount:blues.length,buildingCount:buildings.length,counts:Object.fromEntries(['housing','villas','offices','commercial','institutional'].map(k=>[k,buildings.filter(b=>b.kind===k).length]))};
}
