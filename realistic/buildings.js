import {governmentApartment,governmentBungalow} from './government-housing.js';
import * as T from 'three';
import {buildProjectDesign} from './project-designs.js';
import {mergeGeometries} from 'three/addons/BufferGeometryUtils.js';
const PI=Math.PI;
export function applyArchitectureMaterial(material,kind){material.userData.architectureShader=kind;if(kind==='canopy'){material.userData.ribPattern={value:1};material.onBeforeCompile=shader=>{shader.uniforms.uCanopyRibs=material.userData.ribPattern;shader.vertexShader='varying vec3 vCanopyLocal;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCanopyLocal=transformed;');shader.fragmentShader='varying vec3 vCanopyLocal;uniform float uCanopyRibs;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat ribPhase=atan(vCanopyLocal.z,vCanopyLocal.x)*64./6.28318530718;float ribAA=max(fwidth(ribPhase),.0001);float ribWidth=.13*64./(6.28318530718*max(length(vCanopyLocal.xz),6.));float ribCoverage=(1.-smoothstep(ribWidth-ribAA,ribWidth+ribAA,abs(fract(ribPhase+.5)-.5)))*min(1.,ribWidth/ribAA);diffuseColor.rgb*=1.-uCanopyRibs*ribCoverage*.20;');};material.customProgramCacheKey=()=> 'mobile-canopy-ribs-aa-v1';}else if(kind==='housing'){material.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 vHousingP;varying vec3 vHousingN;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHousingP=position;vHousingN=normal;');shader.fragmentShader='varying vec3 vHousingP;varying vec3 vHousingN;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(abs(vHousingN.y)<.5){float u=abs(vHousingN.x)>.5?vHousingP.z:vHousingP.x;float px=mod(u,5.),py=mod(vHousingP.y,3.2);float pane=step(1.,px)*step(px,3.2)*step(.8,py)*step(py,2.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.27,.29),pane);}');};material.customProgramCacheKey=()=> 'phone-housing-facades';}}
export function buildCompletedCity(scene,city,sites,m,additions=[],{mobile=false,preparedArchitecture=null}={}){
 const root=new T.Group();root.name='Completed Amaravati architecture';scene.add(root);
 const models=[],colliders=[],grounds=[],publicSpaces=[],canopy=[],interiors=[],groundMaterials=new Map();let buildingCount=0;const hiddenSites=new Set();
 const defaultStyle='Interpretive geometry; final elevations not verified';
 function batch(name,site,x,z){
  const group=new T.Group();group.name=name;group.position.set(x,city.ground(x,z)??site.groundElevation??0,z);root.add(group);const bins=new Map();
  const add=(g,material)=>{g=g.index?g.toNonIndexed():g;const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=[],sx=material===m.glass?12:3,sy=material===m.glass?17.2:3;for(let i=0;i<p.count;i++){const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));if(ny>nx&&ny>nz)uv.push(p.getX(i)/sx,p.getZ(i)/sy);else if(nx>nz)uv.push(p.getZ(i)/sx,p.getY(i)/sy);else uv.push(p.getX(i)/sx,p.getY(i)/sy);}g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(!bins.has(material))bins.set(material,[]);bins.get(material).push(g);return g};
  const box=(x,y,z,w,h,d,material=m.concrete)=>{if(y+h<=.6&&y<=.2&&(material===m.grass||material===m.stone)){if(!groundMaterials.has(material)){const ground=material.clone();ground.polygonOffset=true;ground.polygonOffsetFactor=ground.polygonOffsetUnits=material===m.grass?-1:-2;ground.userData.cityGroundSurface=true;groundMaterials.set(material,ground);}material=groundMaterials.get(material);}const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);add(g,material)};
  const cylinder=(x,y,z,r,h,material=m.ivory,rt=r,n=32,open=false)=>{const g=new T.CylinderGeometry(rt,r,h,n,1,open);g.translate(x,y+h/2,z);add(g,material)};
  const beam=(a,b,r=.2,material=m.ivory)=>{const v=new T.Vector3(...b).sub(new T.Vector3(...a));const g=new T.CylinderGeometry(r,r,v.length(),6);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()));g.translate(...a.map((v,i)=>(v+b[i])/2));add(g,material)};
  const ring=(r1,r2,y,material=m.stone,n=128)=>{const g=new T.RingGeometry(r1,r2,n);g.rotateX(-PI/2);g.translate(0,y,0);add(g,material)};
  const collider=(x,z,w,d,angle=0)=>colliders.push({angle,x:group.position.x+x,z:group.position.z+z,w,d,base:group.position.y,site:site.id});
  const floor=(x,z,w,d,y=0,angle=0)=>grounds.push({angle,x:group.position.x+x,z:group.position.z+z,w,d,y:group.position.y+y,site:site.id});
  const finish=()=>{for(const[material,gs]of bins){const merged=mergeGeometries(gs);const mesh=new T.Mesh(merged,material);mesh.castShadow=!material.userData.cityGroundSurface;mesh.receiveShadow=true;group.add(mesh);gs.forEach(g=>g.dispose())}return group};
  return{site,group,add,box,cylinder,beam,ring,collider,floor,finish};
 }
 function register(site,group,extra={}){models.push({site,group,entrance:[group.position.x,group.position.z-125],height:40,design:defaultStyle,...extra});}
 function platform(b,w,d,garden=false){b.box(0,-.35,0,w,.45,d,garden?m.grass:m.stone);b.floor(0,0,w,d,.1);if(garden){b.box(0,.1,0,5,.08,d*.94,m.stone);b.box(0,.1,0,w*.94,.08,5,m.stone);}}
 function tower(b,x,z,w,d,h,diagrid=false){
  const fit=b.site.roadClearance?.find(f=>Math.abs(f.from[0]-x)<.01&&Math.abs(f.from[1]-z)<.01);
  if(fit){[x,z]=fit.to;w=fit.width;d=fit.depth;}
  const compact=b.site.id.startsWith('financial-');
  const floors=Math.round(h/4.3);b.box(x,0,z,w+(compact?2:14),.45,d+(compact?2:18),m.stone);
  const shape=new T.Shape(),r=2,xx=-w/2,zz=-d/2;shape.moveTo(xx+r,zz);shape.lineTo(xx+w-r,zz);shape.quadraticCurveTo(xx+w,zz,xx+w,zz+r);shape.lineTo(xx+w,zz+d-r);shape.quadraticCurveTo(xx+w,zz+d,xx+w-r,zz+d);shape.lineTo(xx+r,zz+d);shape.quadraticCurveTo(xx,zz+d,xx,zz+d-r);shape.lineTo(xx,zz+r);shape.quadraticCurveTo(xx,zz,xx+r,zz);const core=new T.ExtrudeGeometry(shape,{depth:h-2,bevelEnabled:false,curveSegments:5});core.rotateX(-PI/2);core.translate(x,2,z);b.add(core,m.glass);
  for(let y=2;y<h;y+=4.3){b.box(x,y,z,w+.45,.22,d+.45,m.ivory)}
  for(const s of[-1,1]){
   for(let xx=-w/2;xx<w/2+.1;xx+=w/12)b.box(x+xx,2,z+s*(d/2+.1),.13,h-2,.15,m.silver);
   for(let zz=-d/2;zz<d/2+.1;zz+=d/12)b.box(x+s*(w/2+.1),2,z+zz,.15,h-2,.13,m.silver);
   if(diagrid){for(let y=2;y<h-3;y+=25.8){const y2=Math.min(y+25.8,h);for(let i=0;i<2;i++){const a=-w/2+i*w/2,c=-d/2+i*d/2;b.beam([x+a,y,z+s*(d/2+.7)],[x+a+w/2,y2,z+s*(d/2+.7)],.55,m.ivory);b.beam([x+a+w/2,y,z+s*(d/2+.7)],[x+a,y2,z+s*(d/2+.7)],.55,m.ivory);b.beam([x+s*(w/2+.7),y,z+c],[x+s*(w/2+.7),y2,z+c+d/2],.55,m.ivory);b.beam([x+s*(w/2+.7),y,z+c+d/2],[x+s*(w/2+.7),y2,z+c],.55,m.ivory);b.box(x+a+w/4,(y+y2)/2-.7,z+s*(d/2+.75),1.4,1.4,.2,m.silver)}}}
  }
  b.box(x,h,z,w+1.4,1.4,d+1.4,m.ivory);b.box(x,h+1.4,z,w*.52,5,d*.5,m.dark);
  for(let i=-1;i<=1;i++){b.box(x+i*4,h+1.5,z+d*.34,3,1.8,3,m.silver);b.cylinder(x+i*4,h+3.3,z+d*.34,1.1,.12,m.dark,1.1,16)}
  for(const side of[-1,1]){b.box(x+side*(w/2-3),.45,z-d/2-(compact?1.2:5),4,.55,compact?1.4:5,m.concrete);b.box(x+side*(w/2-3),1,z-d/2-(compact?1.2:5),3.5,.15,compact?1.25:4.5,m.wood);}
  b.box(x,4.4,z-d/2-(compact?.8:4),Math.min(w*.65,24),.28,compact?2.4:9,m.silver);for(const side of[-1,1]){b.box(x+side*7,.45,z-d/2-(compact?1.6:6),.16,3.9,.16,m.bronze);b.box(x+side*1.65,.5,z-d/2-.35,2.9,3.5,.12,m.glass);b.box(x+side*.25,1.2,z-d/2-.55,.045,1.1,.05,m.silver)}
  b.collider(x,z,w,d);buildingCount++;return{x,z,w,d};
 }
 function chamber(b,x,z,r,rows,material){
  b.cylinder(x,.4,z,r,.3,m.wood,r,64);b.cylinder(x,.5,z,r,8.5,m.wood,r,64,true);
  // Wide door opening is represented by a low threshold on the public side.
  for(let k=0;k<rows;k++){const rad=8+k*2.45,n=14+k*5;for(let i=0;i<n;i++){const a=.05*PI+i/(n-1)*.9*PI,xx=x+rad*Math.cos(a),zz=z+rad*Math.sin(a)-r*.25;b.box(xx,.8+k*.12,zz,1.05,.45,.85,material);b.box(xx,.8+k*.12,zz+.4,1.05,1.1,.16,material);b.box(xx,.9+k*.12,zz-1.1,1.3,.8,.6,m.wood);b.box(xx,1.72+k*.12,zz-1.1,.3,.03,.2,m.dark)}}
  b.box(x,.5,z-r*.4,10,.6,4,m.stone);b.box(x,1.1,z-r*.4,8,.9,1.5,m.wood);
 }
 function legislature(site){
  const[x,z]=site.world,b=batch(site.name,site,x,z);platform(b,174,174);buildingCount++;
  // A continuous rounded-square trumpet roof, matching the published silhouette.
  const prof=[[.15,250],[.7,200],[1.3,150],[2.8,108],[5,78],[8,59],[13,43],[21,33],[35,27],[53,24],[75,23],[95,24],[112,26]];
  const path=new T.CatmullRomCurve3(prof.map(([r,y])=>new T.Vector3(r,y,0))),p=path.getPoints(mobile?80:120),N=mobile?128:192,vertices=[],uv=[],indices=[];
  const point=(r,y,a)=>{const f=1+(1/Math.pow(Math.cos(a)**4+Math.sin(a)**4,.25)-1)*(r/112)**2;return new T.Vector3(r*f*Math.cos(a),y,r*f*Math.sin(a))};
  for(const v of p)for(let i=0;i<N;i++){const q=point(v.x,v.y,i/N*2*PI);vertices.push(q.x,q.y,q.z);uv.push(q.x/4,q.z/4)}
  for(let j=0;j<p.length-1;j++){const y=(p[j].y+p[j+1].y)/2;if(y>34&&y<64)continue;for(let i=0;i<N;i++){const a=j*N+i,c=j*N+(i+1)%N,d=(j+1)*N+(i+1)%N,e=(j+1)*N+i;indices.push(a,e,c,c,e,d)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();const roof=new T.Mesh(g,m.silver);roof.material=roof.material.clone();roof.material.side=T.DoubleSide;roof.castShadow=roof.receiveShadow=true;roof.name='Canopy and 250 metre spire';b.group.add(roof);canopy.push(roof);
  const ribGroup=new T.Group();b.group.add(ribGroup);const ribs=[];for(let i=0;i<(mobile?64:144);i++){const a=i/(mobile?64:144)*2*PI,pts=p.filter(p=>p.x>6).map(p=>point(p.x,p.y+(mobile?1:.6),a));ribs.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),mobile?64:128,.13,4,false))}if(mobile)applyArchitectureMaterial(roof.material,'canopy');const ribMesh=new T.Mesh(mergeGeometries(ribs),m.ivory);ribs.forEach(g=>g.dispose());ribGroup.add(ribMesh);canopy.push(ribGroup);
  const neck=[];for(const direction of[-1,1])for(let i=0;i<32;i++){const pts=[];for(let j=0;j<=32;j++){const t=j/32,y=33+t*32,r=22*Math.exp(-t*1.17),a=i/32*2*PI+direction*t*1.12;pts.push(new T.Vector3(r*Math.cos(a),y,r*Math.sin(a)))}neck.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),32,.16,4,false))}const lattice=new T.Mesh(mergeGeometries(neck),m.ivory);neck.forEach(g=>g.dispose());b.group.add(lattice);canopy.push(lattice);
  const bowlProfile=new T.CatmullRomCurve3([[73,.35],[76,2],[85,8],[98,15],[109,22],[112,26]].map(([r,y])=>new T.Vector3(r,y,0))),bp=bowlProfile.getPoints(mobile?48:64),bv=[],bi=[],bn=mobile?128:192;
  for(const q of bp)for(let i=0;i<bn;i++){const pt=point(q.x,q.y,i/bn*2*PI);bv.push(pt.x,pt.y,pt.z)}
  for(let j=0;j<bp.length-1;j++)for(let i=0;i<bn;i++){const angle=i/bn*2*PI;if(Math.abs(angle-1.5*PI)<.13&&bp[j].y<9)continue;const a=j*bn+i,c=j*bn+(i+1)%bn,e=(j+1)*bn+i,d=(j+1)*bn+(i+1)%bn;bi.push(a,e,c,c,e,d)}
  const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(bv,3));bg.setIndex(bi);bg.computeVertexNormals();const bowl=new T.Mesh(bg,m.ivory);bowl.castShadow=bowl.receiveShadow=true;b.group.add(bowl);canopy.push(bowl);
  const soffit=[];for(let y=2;y<26;y+=.62){let q=bp.reduce((best,v)=>Math.abs(v.y-y)<Math.abs(best.y-y)?v:best,bp[0]);const pts=[];for(let i=0;i<=(mobile?96:256);i++){const a=i/(mobile?96:256)*2*PI;if(Math.abs(a-1.5*PI)<.14&&y<9){if(pts.length>2){soffit.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length,.095,3,false));pts.length=0;}continue;}pts.push(point(q.x+.2,y,a));}if(pts.length>2)soffit.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length,.095,3,false));}
  const soffitMesh=new T.Mesh(mergeGeometries(soffit),m.bronze);soffit.forEach(g=>g.dispose());b.group.add(soffitMesh);canopy.push(soffitMesh);
  for(const side of[-1,1]){b.box(side*11,0,-77,1.2,9,2,m.bronze);b.box(side*4,.4,-76.7,7.8,4,.16,m.glass);b.box(side*.4,1,-77,.06,1.6,.08,m.silver);b.box(side*18,.1,-83,8,.5,3,m.stone);}
  b.box(0,8.7,-77,23,.4,2,m.bronze);
  for(let y=0;y<=13.5;y+=4.5){
   const s=new T.Shape();s.moveTo(-78,-78);s.lineTo(78,-78);s.lineTo(78,78);s.lineTo(-78,78);s.closePath();const voidPath=new T.Path();voidPath.absarc(0,0,19,0,2*PI,true);s.holes.push(voidPath);
   for(const[xx,zz,r]of[[-45,45,26],[45,-45,22]]){const h=new T.Path();h.absarc(xx,-zz,r,0,2*PI,true);s.holes.push(h)}
   const fg=new T.ExtrudeGeometry(s,{depth:.34,bevelEnabled:false});fg.rotateX(-PI/2);fg.translate(0,y,0);b.add(fg,m.concrete);
  }
  b.cylinder(0,.1,0,20,.2,m.stone,20,64);
  for(const s of[-1,1]){
   for(let k=-2;k<=2;k++){const t=k*22;b.beam([s*63,0,t],[s*83,21,t-5],.55);b.beam([s*63,0,t],[s*83,21,t+5],.55);b.beam([t,0,s*63],[t-5,21,s*83],.55);b.beam([t,0,s*63],[t+5,21,s*83],.55)}
   for(let k=-15;k<=15;k++){const t=k*5;if(Math.abs(t)>11){b.box(t,.5,s*77,4.8,12.5,.13,m.glass);b.box(s*77,.5,t,.13,12.5,4.8,m.glass)}b.box(t,.5,s*77,.12,13,.18,m.bronze);b.box(s*77,.5,t,.18,13,.12,m.bronze)}
   for(let y=4.5;y<=13.5;y+=4.5){b.box(0,y,s*78,158,.25,1.3,m.ivory);b.box(s*78,y,0,1.3,.25,158,m.ivory)}
   b.collider(-44,s*77,65,1);b.collider(44,s*77,65,1);b.collider(s*77,-44,1,65);b.collider(s*77,44,1,65);
  }
  chamber(b,-45,45,26,7,m.seat);chamber(b,45,-45,22,5,m.burgundy);
  const rampPts=[];for(let i=0;i<=240;i++){const a=i/240*PI*2.4,y=.4+i/240*14.2;rampPts.push([a,y]);}
  const rv=[],ri=[];rampPts.forEach(([a,y])=>{for(const r of[20.5,25.5])rv.push(r*Math.cos(a),y,r*Math.sin(a))});for(let i=0;i<240;i++)ri.push(2*i,2*i+2,2*i+1,2*i+1,2*i+2,2*i+3);const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rv,3));rg.setIndex(ri);rg.computeVertexNormals();b.add(rg,m.concrete);
  for(const r of[20.5,25.5]){const pts=rampPts.map(([a,y])=>new T.Vector3(r*Math.cos(a),y+1.1,r*Math.sin(a)));b.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),240,.045,4,false),m.bronze);for(let i=0;i<rampPts.length;i+=5){const[a,y]=rampPts[i];b.beam([r*Math.cos(a),y,r*Math.sin(a)],[r*Math.cos(a),y+1.1,r*Math.sin(a)],.025,m.bronze)}}
  b.ring(19,29,14.7,m.stone);b.floor(0,0,166,166,.2);
  for(const[sx,sz]of[[-1,-1],[1,1]])for(let y=0;y<13;y+=4.5)for(let i=0;i<3;i++)for(let j=0;j<3;j++){const xx=sx*(34+i*14),zz=sz*(34+j*14);b.box(xx,y+1.0,zz,4,.15,1.7,m.wood);b.box(xx,y+.3,zz+1.4,1,.55,.8,m.seat);b.box(xx+6,y,zz,.1,3.4,12,m.concrete)}
  b.ring(0,181,-.18,m.water);b.ring(181,190,.06,m.stone);
  for(const axis of[0,1]){const xx=axis?136:0,zz=axis?0:-136;b.box(xx,-.1,zz,axis?110:19,.4,axis?15:110,m.stone);b.floor(xx,zz,axis?110:19,axis?15:110,.3);for(const s of[-1,1])b.beam(axis?[82,1,s*7]:[s*9,1,-82],axis?[191,1,s*7]:[s*9,1,-191],.045,m.bronze)}
  for(let i=0;i<64;i++){const a=i/64*2*PI,xx=187*Math.cos(a),zz=187*Math.sin(a);b.cylinder(xx,.1,zz,.1,2.2,m.dark,.1,8);b.cylinder(xx,2.3,zz,.17,.18,m.lamp,.17,8)}
  const group=b.finish();interiors.push({group,x,z,kind:'assembly'});register(site,group,{height:250,entrance:[x,z-207],radius:195,design:'Published Foster + Partners trumpet canopy; 250 m spire. Chamber layout and details interpreted.',water:{x,z,r:181,inner:113},canopy:true,ribGroup,roof});
 }
 function court(site){const courtGlass=m.glass.clone();courtGlass.map=null;courtGlass.color.set(0x718f94);courtGlass.roughness=.18;const[x,z]=site.world,b=batch(site.name,site,x,z);platform(b,228,228);buildingCount++;publicSpaces.push({x,z:z-160,w:232,d:114,noTrees:true});
  const R=y=>y<7?111:114*Math.sqrt(Math.max(.04,1-(y-7)/33));
  const perimeter=(r,a)=>{const f=1/Math.pow(Math.cos(a)**4+Math.sin(a)**4,.25);return[r*f*Math.cos(a),r*f*Math.sin(a)]};
  const lift=(xx,zz,y)=>9*Math.exp(-xx*xx/(2*30*30))*Math.pow(T.MathUtils.clamp(-zz/105,0,1),8)*Math.exp(-Math.max(0,y-7)/15);
  const skin=[],skinIndices=[],rows=76,N=192;for(let j=0;j<=rows;j++){const y=j/rows*38;for(let i=0;i<N;i++){const[xx,zz]=perimeter(R(y),i/N*2*PI);skin.push(xx,y+lift(xx,zz,y),zz)}}for(let j=0;j<rows;j++)for(let i=0;i<N;i++){const a=j*N+i,c=j*N+(i+1)%N,e=(j+1)*N+i,d=(j+1)*N+(i+1)%N;skinIndices.push(a,e,c,c,e,d)}const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(skin,3));sg.setIndex(skinIndices);sg.computeVertexNormals();const lower=sg.clone(),upper=sg.clone(),split=Math.floor(7/38*rows)*N*6;lower.setIndex(skinIndices.slice(0,split));upper.setIndex(skinIndices.slice(split));b.add(lower,courtGlass);b.add(upper,m.ivory);sg.dispose();
  for(let i=0;i<8;i++){const y=.4+i*4.4,shape=new T.Shape();for(let k=0;k<=128;k++){const[xx,zz]=perimeter(R(y)-.5,k/128*2*PI);if(k===0)shape.moveTo(xx,-zz);else shape.lineTo(xx,-zz)}shape.closePath();const hole=new T.Path();hole.absarc(0,0,25,0,2*PI,true);shape.holes.push(hole);const fg=new T.ShapeGeometry(shape);fg.rotateX(-PI/2);fg.translate(0,y,0);b.add(fg,m.ivory);}
  for(let i=0;i<64;i++){const a=i/64*2*PI;for(let j=0;j<8;j++){const y=j*4.4,[xx,zz]=perimeter(R(y)+.15,a),[ex,ez]=perimeter(R(y+4.4)+.15,a);b.beam([xx,y,zz],[ex,y+4.4,ez],.075,m.silver)}}
  // The published stupa form is a layered, rounded-square mound with a central oculus.
  // It is not a separate hemispherical dome atop a square pyramid.
  for(let j=0;j<34;j++){const y=7+j*.92,r=R(y),vs=[],ids=[],n=192;for(const rr of[r+1,r+4])for(let i=0;i<n;i++){const a=i/n*2*PI,f=1/Math.pow(Math.cos(a)**4+Math.sin(a)**4,.25),xx=rr*f*Math.cos(a),zz=rr*f*Math.sin(a);vs.push(xx,y+lift(xx,zz,y),zz);}for(let i=0;i<n;i++)ids.push(i,i+n,(i+1)%n,(i+1)%n,i+n,(i+1)%n+n);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(ids);g.computeVertexNormals();b.add(g,m.ivory);}
  // The lower fins lift continuously into the entrance, backed by a deep glazed atrium.
  const cv=[],ci=[];for(let j=0;j<=12;j++)for(let i=0;i<=48;i++){const xx=-42+i/48*84,zz=-115+j/12*32,yy=7+lift(xx,zz,7);cv.push(xx,yy,zz);}for(let j=0;j<12;j++)for(let i=0;i<48;i++){const a=j*49+i;ci.push(a,a+49,a+1,a+1,a+49,a+50)}const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(cv,3));cg.setIndex(ci);cg.computeVertexNormals();b.add(cg,m.ivory);
  for(let xx=-38;xx<=38;xx+=4){const top=7+lift(xx,-105,7);if(Math.abs(xx)>5)b.box(xx,.3,-99,3.9,top-.3,.14,courtGlass);b.box(xx,.3,-99.2,.10,top,.18,m.bronze);b.cylinder(xx,0,-89,.16,Math.min(top,13),m.ivory,.16,12);}
  for(let y=3.6;y<14;y+=3.6)b.box(0,y,-99.25,76,.13,.15,m.bronze);
  for(const side of[-1,1]){b.box(side*2.1,.2,-99.4,3.9,3.1,.12,courtGlass);b.box(side*.18,1.1,-99.55,.045,1.2,.08,m.silver);}
  for(const side of[-1,1]){b.box(side*43,0,-163,57,.22,72,m.stone);b.box(side*43,.23,-163,53,.03,68,m.water);b.collider(side*43,-163,53,68);for(const edge of[-1,1])b.box(side*43+edge*28.2,.18,-163,.2,.2,72,m.concrete);}
  b.box(0,.07,-160,19,.12,105,m.stone);b.floor(0,-160,19,105,.2);
  const skylight=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;skylight.push(new T.Vector3(27*Math.cos(a),34.5,20*Math.sin(a)));}b.add(new T.TubeGeometry(new T.CatmullRomCurve3(skylight),128,.18,6,false),m.bronze);const lens=new T.SphereGeometry(1,48,16,0,Math.PI*2,Math.PI/2,Math.PI/3);lens.scale(26,3.5,19);lens.translate(0,37.5,0);b.add(lens,courtGlass);
  for(const s of[-1,1])for(let k=0;k<16;k++)b.box(0,k*.18,s*(113-k*.35),34,.2,1,m.stone);
  for(let i=-3;i<=3;i++)b.box(i*8,.5,-105,.35,8,.35,m.ivory);b.collider(-63,0,84,210);b.collider(63,0,84,210);b.collider(0,35,42,140);b.finish();register(site,b.group,{height:40,entrance:[x,z-208],radius:155,design:'Published stupa-inspired scheme with facade fins sweeping into a lifted entrance arch, deep glazed atrium, rooflight depression and reflecting forecourt. Current final revision unverified; concealed details interpreted.'});}
 function offices(site){const[x,z]=site.world,b=batch(site.name,site,x,z);const n=site.id==='agc-e-11'?2:3;platform(b,130,site.bounds[3]-site.bounds[1]-12,true);for(let i=0;i<n;i++){const dz=(i-(n-1)/2)*(n===2?168:133),h=site.id==='agc-e-12'&&i===0?220:178;tower(b,0,dz,48,54,h,true);b.box(0,0,dz-32,18,5,10,m.glass);b.box(0,4.7,dz-36,23,.4,13,m.ivory);b.box(39,.18,dz,5,.08,100,m.stone);b.box(49,.12,dz,8,.08,64,m.water);for(let sx=-1;sx<=1;sx+=2){b.box(sx*35,.16,dz+35,14,.45,3,m.concrete);b.box(sx*35,.61,dz+35,13.5,.1,2.5,m.wood);}}b.finish();register(site,b.group,{height:220,entrance:[x+62,z],radius:240,design:'Five published diagrid Secretariat/HoD towers, with articulated curtain walls, entrance canopies and landscaped podiums. Four 178 m and GAD 220 m are consultant design values; tower identities within parcels interpreted.'});}
 const housingWall=mobile?m.concrete.clone():m.concrete;
 if(mobile)applyArchitectureMaterial(housingWall,'housing');
 function apartment(b,x,z,w,d,h,compound=false){
  if(!compound&&governmentApartment(b,m,x,z,w,d,h,{mobile})){b.collider(x,z,w,d);buildingCount++;return;}
  if(compound){b.box(x,0,z,w*.20,h,d,housingWall);for(const r of[-1,0,1])b.box(x,0,z+r*d*.36,w,h,d*.26,housingWall);}else b.box(x,0,z,w,h,d,housingWall);b.box(x,0,z,w*.14,h+.6,d+1,m.ivory);
  for(let y=3;y<h-1;y+=3.2)for(const s of[-1,1])for(let xx=-w/2+3;xx<w/2-1;xx+=5.4){b.box(x+xx,y,z+s*(d/2+.1),2.3,1.8,.15,m.glass);b.box(x+xx,y-.2,z+s*(d/2+1.1),3.4,.18,2.1,m.ivory);b.box(x+xx,y,z+s*(d/2+2),3.4,.9,.08,m.silver)}
  if(!mobile)for(const side of[-1,1])for(let y=3;y<h-1;y+=3.2)for(let zz=-d/2+3;zz<d/2-1;zz+=5){b.box(x+side*(w/2+.1),y,z+zz,.14,1.8,2.2,m.glass);b.box(x+side*(w/2+.3),y-1,z+zz,.65,.13,3.2,m.ivory);}
  if(compound){for(const r of[-1,0,1])b.box(x,h,z+r*d*.36,w+1,.7,d*.26+.6,m.ivory);b.box(x,h,z,w*.22,.7,d,m.ivory);for(const side of[-1,1])b.box(x+side*w*.35,0,z,w*.065,h+2.8,d*.8,m.ivory);}else b.box(x,h,z,w+1,1,d+1,m.ivory);b.box(x,h+1,z,w*.4,2.5,d*.4,m.dark);
  for(const side of[-1,1]){b.box(x+side*w*.36,h+1,z,3,1.1,4,m.silver);b.box(x+side*w*.32,.1,z-d/2-2,4,.35,2,m.stone);}b.box(x,3.2,z-d/2-1.5,6,.2,3,m.ivory);b.collider(x,z,w,d);buildingCount++;
 }
 function residential(site){const[x,z]=site.world,b=batch(site.name,site,x,z),w=site.bounds[2]-site.bounds[0],d=site.bounds[3]-site.bounds[1];platform(b,w*.94,d*.94,true);
  if(site.id==='happynest'){
   // Twelve towers enclose a shared amenity spine, as in the APCRDA site plan.
   publicSpaces.push({x,z,w:w*.94,d:d*.94});
   const positions=[[-.17,-.39],[.17,-.39],[-.38,-.25],[.38,-.25],[-.32,-.06],[.32,-.06],[-.32,.14],[.32,.14],[-.38,.33],[.38,.33],[-.17,.41],[.17,.41]];
   for(const[px,pz]of positions)apartment(b,px*w,pz*d,Math.min(34,w*.17),Math.min(42,d*.13),61,true);
   b.box(0,0,0,w*.12,8,d*.085,m.concrete);b.box(0,8,0,w*.14,.5,d*.10,m.ivory);b.box(0,0,-d*.14,w*.13,.25,d*.08,m.stone);b.box(0,.27,-d*.14,w*.11,.04,d*.065,m.water);b.collider(0,-d*.14,w*.11,d*.065);b.collider(0,0,w*.12,d*.085);
   for(const side of[-1,1]){b.box(side*w*.13,.13,0,3,.08,d*.6,m.stone);for(let j=-3;j<=3;j++)b.box(side*w*.13,.2,j*d*.07,.2,.8,.2,m.lamp);}
   b.box(w*.44,.15,0,w*.065,.04,d*.22,m.seat);for(const edge of[-1,1])b.box(w*.44+edge*w*.027,.2,0,.08,.03,d*.21,m.paint);
  }
  else if(/principal|judge/i.test(site.name)){for(let i=0;i<4;i++)for(let j=0;j<5;j++){const xx=(i-1.5)*Math.min(62,w/4.4),zz=(j-2)*Math.min(72,d/5.4);governmentBungalow(b,m,xx,zz);b.collider(xx,zz,21,23);buildingCount++;}}
  else if(['agc-d-16b','agc-d-05c','agc-d-11b'].includes(site.id)){for(let i=0;i<2;i++)for(let j=0;j<3;j++)apartment(b,(i-.5)*w*.49,(j-1)*d*.30,Math.min(35,w*.35),Math.min(28,d*.15),42);}
  else {const n=Math.max(2,Math.min(6,Math.floor(d/55))),h=/group d/i.test(site.name)?29:42;for(let i=0;i<n;i++)apartment(b,0,(i-(n-1)/2)*Math.min(60,d/(n+.2)),Math.min(45,w*.65),26,h);}
  b.finish();register(site,b.group,{height:61,entrance:[x+w*.45,z-d*.45],radius:Math.max(w,d)*.55,design:site.designCertainty||(site.id==='happynest'?'12 towers, G+18 floors, documented by APCRDA. Facade and amenity details interpreted.':'Confirmed housing project and official parcel; completed elevations and block counts are representative.')});
 }
 function quantumCentre(b){
  // D-shaped G+1 building and paired flared fins from APCRDA's published banner.
  const rx=34,rz=24,back=12,bodyHeight=12.2,frontZ=x=>-rz*Math.sqrt(Math.max(0,1-(x/rx)**2));
  platform(b,100,90,true);
  const plan=new T.Shape();plan.moveTo(-rx,0);plan.absellipse(0,0,rx,rz,PI,0,true);plan.lineTo(rx,-back);plan.lineTo(-rx,-back);plan.closePath();
  function slab(shape,y,height,material){const g=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:mobile?40:80});g.rotateX(-PI/2);g.translate(0,y,0);b.add(g,material);}
  const glass=new T.MeshStandardMaterial({name:'AQCC continuous blue curved glazing',color:0x315a71,roughness:.23,metalness:.38});
  slab(plan,.6,bodyHeight-.6,glass);slab(plan,.35,.38,m.ivory);slab(plan,bodyHeight,.5,m.ivory);
  // Slender vertical frames trace the actual curved facade, rather than a box grid.
  const n=mobile?56:88;
  for(let i=0;i<=n;i++){const a=PI-i/n*PI,x=rx*Math.cos(a),z=-rz*Math.sin(a)-.12;b.beam([x,.72,z],[x,bodyHeight+.15,z],.07,m.silver);}
  for(const y of [6.3,11.95])for(let i=0;i<n;i++){const a=PI-i/n*PI,c=PI-(i+1)/n*PI;b.beam([rx*Math.cos(a),y,-rz*Math.sin(a)-.13],[rx*Math.cos(c),y,-rz*Math.sin(c)-.13],.065,m.silver);}
  for(const side of [-1,1])for(let z=1;z<back;z+=2.7)b.box(side*(rx+.04),.75,z,.14,11.2,.13,m.silver);
  // The white emblem is architectural volume: two slim masts flare across the glass.
  function finBand(sign,lo,hi,height,segments){const v=[],indices=[];
   for(let i=0;i<=segments;i++){const x=lo+(hi-lo)*i/segments,z=frontZ(x)-.75,top=height(x);for(const [y,d]of [[.55,0],[top,0],[.55,1.15],[top,1.15]])v.push(sign*x,y,z+d);}
   for(let i=0;i<segments;i++){const a=i*4,c=a+4;indices.push(a,c,a+1,a+1,c,c+1,a+2,a+3,c+2,a+3,c+3,c+2,a+1,c+1,a+3,a+3,c+1,c+3,a,a+2,c,a+2,c+2,c);}
   const end=segments*4;indices.push(0,1,2,1,3,2,end,end+2,end+1,end+1,end+2,end+3);
   if(sign>0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(indices);g.computeVertexNormals();b.add(g,m.ivory);
  }
  for(const sign of [-1,1]){finBand(sign,.48,4.4,()=>25.4,12);finBand(sign,4.4,25,x=>.8+12.2*((25-x)/20.6)**2.15,mobile?32:64);}
  // Recessed rear roof terraces and screened services visible in the reference.
  b.box(0,12.7,5,46,1.45,12,m.ivory);b.box(0,14.15,7,35,.4,8,m.ivory);b.box(0,12.9,-1.2,40,.8,.12,glass);
  for(const x of [-11,0,11]){b.box(x,14.55,7,6,1.1,3,m.silver);for(let i=-2;i<=2;i++)b.box(x+i,15.65,7,.12,.12,3.2,m.dark);}
  // Curved pedestrian apron, front lawns and entry walk stay inside the campus.
  const apron=new T.Shape();apron.moveTo(-40,0);apron.absellipse(0,0,40,31.5,PI,0,true);apron.lineTo(36,0);apron.absellipse(0,0,36,26,0,PI,false);apron.closePath();slab(apron,.14,.12,m.stone);
  b.box(0,.16,-37,4,.12,15,m.stone);for(const side of [-1,1]){b.box(side*43,.13,0,4,.12,70,m.stone);b.box(side*18,.14,-36,20,.08,1.4,m.stone);for(const x of [8,27])b.cylinder(side*x,.18,-34,1.1,.55,m.leaf,1.35,12);}
  // Segmented collision follows the curved footprint and leaves the outer corners clear.
  for(let x=-32;x<=32;x+=4){const z=frontZ(x);b.collider(x,(z+back)/2,4,back-z);}
  publicSpaces.push({x:b.group.position.x,z:b.group.position.z-34,w:58,d:24,noTrees:true,site:'quantum-centre'});
  b.group.userData.form='D-shaped footprint, curved curtain wall and paired sweeping white fins';
  if(typeof document!=='undefined')for(const [word,x]of [['QUANTUM',18],['VALLEY',-18]]){
   const canvas=document.createElement('canvas');canvas.width=mobile?512:1024;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#17283c';ctx.font='bold 98px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(word,canvas.width/2,65,canvas.width-12);
   const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const label=new T.Mesh(new T.PlaneGeometry(word==='QUANTUM'?14:11,2.25),new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.1,side:T.DoubleSide,depthWrite:false}));label.position.set(x,13.65,frontZ(x)-.6);label.rotation.y=Math.atan2(x/(rx*rx),frontZ(x)/(rz*rz));label.name='Quantum Valley roof signage';b.group.add(label);
  }
  buildingCount++;
 }
 function quantum(site){const[x,z]=site.world;let xx=x,zz=z;if(site.id==='quantum-t1')xx-=135;if(site.id==='quantum-t2')xx+=135;const b=batch(site.name,site,xx,zz);
  if(site.id==='quantum-centre')quantumCentre(b);else{platform(b,105,100);tower(b,0,0,52,58,205,false);}
  b.finish();register(site,b.group,{height:site.id==='quantum-centre'?25.4:205,entrance:[xx,zz-(site.id==='quantum-centre'?43:73)],radius:site.id==='quantum-centre'?70:100,design:site.id==='quantum-centre'?'Curved glass frontage, twin flared white fins and stepped roof from APCRDA’s design and construction reference.':'L&T confirms twin B+G+47 office towers. Height and facade interpreted; placement schematic within official Quantum Valley parcel.'});}

 if(preparedArchitecture){root.add(...preparedArchitecture.root.children);models.push(...preparedArchitecture.models);colliders.push(...preparedArchitecture.colliders);grounds.push(...preparedArchitecture.grounds);publicSpaces.push(...preparedArchitecture.publicSpaces);canopy.push(...preparedArchitecture.canopy);buildingCount=preparedArchitecture.buildingCount;}else{
 for(const site of sites){if(site.modelKind==='temple-expansion'&&site.world){const b=batch(site.name,site,...site.world),design=buildProjectDesign(b,site,m,{mobile});b.finish();buildingCount+=design.structures;register(site,b.group,{...design});continue;}if(!site.world||site.status!=='construction')continue;if(site.id==='agc-e-01b')legislature(site);else if(site.id==='agc-f-01')court(site);else if(['agc-e-11','agc-e-12'].includes(site.id))offices(site);else if(site.id.startsWith('quantum-'))quantum(site);else residential(site);}
 for(let idx=0;idx<additions.length;idx++){
  const site=additions[idx],unlocated=!site.world,[x,z]=site.world||[100000+idx*500,100000];
  if(site.parentOnly){const group=new T.Group();group.position.set(x,city.ground(x,z)||0,z);root.add(group);register(site,group,{height:35,radius:180,parentOnly:true,entrance:[x,site.bounds[1]-10]});continue;}
  const b=batch(site.name,site,x,z),bounds=site.bounds||[x-80,z-80,x+80,z+80],w=bounds[2]-bounds[0],d=bounds[3]-bounds[1];
  const projectDesign=buildProjectDesign(b,site,m,{mobile});
  if(projectDesign){b.finish();buildingCount+=projectDesign.structures;register(site,b.group,{...projectDesign,design:site.designCertainty,unlocated});continue;}
  platform(b,Math.min(w*.95,550),Math.min(d*.95,600),!unlocated);
  if(site.id==='central-residential-gpra'){for(let i=0;i<3;i++)for(let j=0;j<4;j++){if(i===2&&j===3)continue;apartment(b,(i-1)*Math.min(w/3.4,72),(j-1.5)*Math.min(d/4.4,70),30,25,55);}}
  else if(site.id==='governor-complex'){
   for(const[xx,zz,ww,dd]of[[0,-24,72,48],[0,36,94,42],[-115,0,35,38],[100,-28,29,30],[100,25,29,30]]){
    b.box(xx,0,zz,ww,8.4,dd,m.concrete);b.box(xx,8.4,zz,ww+2,.5,dd+2,m.ivory);for(const side of[-1,1])for(let k=-ww/2+4;k<ww/2;k+=6){b.box(xx+k,2,zz+side*(dd/2+.1),2.8,4,.15,m.glass);b.cylinder(xx+k,0,zz+side*(dd/2+3),.38,8.4,m.ivory,.38,12)}b.collider(xx,zz,ww,dd);buildingCount++;
   }
  }else if(site.id==='bits-amaravati'){
   for(let i=0;i<3;i++)for(let j=0;j<3;j++){const xx=(i-1)*110,zz=(j-1)*110;tower(b,xx,zz,68,40,24,false);}
  }else if(site.modelKind==='residential-campus'){apartment(b,-24,0,32,26,42);apartment(b,24,0,32,26,42);}
  else if(site.id==='central-offices-c8-c9'){tower(b,0,-51,Math.min(78,w*.62),53,60,false);tower(b,0,51,Math.min(78,w*.62),53,47,false);}
  else{const h=site.id==='rbi-office'?25:18,fit=tower(b,0,0,Math.min(60,w*.6),Math.min(46,d*.55),h,false);for(let k=-fit.w/2;k<=fit.w/2;k+=4.5)b.box(fit.x+k,0,fit.z-fit.d/2-3,.35,5,.35,m.ivory);}
  b.finish();register(site,b.group,{height:site.id==='central-offices-c8-c9'?60:site.id==='central-residential-gpra'?55:site.id==='governor-complex'?10:30,entrance:[x,Math.max(z-d*.45,z-120)],radius:Math.min(250,Math.max(w,d)*.6),design:site.scope+' '+site.designCertainty,unlocated});
 }
 }
 // Replace existing context within the surveyed site, including oblique boundaries.
 function inRing(x,z,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
 city.omitBuilding=(key,index,x,z)=>models.some(r=>{if(r.unlocated||r.parentOnly||city.confirmedBuildingsOnly&&r.site.kind==='district-amenity')return false;const b=r.site.bounds;if(r.site.modelLayout&&r.site.polygons?.length){if(x<b[0]||x>b[2]||z<b[1]||z>b[3])return false;return r.site.polygons.some(p=>inRing(x,z,p[0])&&!p.slice(1).some(h=>inRing(x,z,h)));}const tile=city.loaded.get(key||city.key(x,z))?.meta,box=tile?.boxes?.[index],padX=(box?.[3]||0)/2,padZ=(box?.[5]||0)/2;return r.site.id==='agc-f-01'?Math.abs(x-r.group.position.x)<116+padX&&z-r.group.position.z>-217-padZ&&z-r.group.position.z<116+padZ:Math.abs(x-r.group.position.x)<(r.site.id==='agc-e-01b'?95:((b[2]-b[0])*.48))&&Math.abs(z-r.group.position.z)<(r.site.id==='agc-e-01b'?95:((b[3]-b[1])*.48))});

 city.generation++;
 function within(c,x,z,pad=0){const dx=x-c.x,dz=z-c.z,a=c.angle||0;return Math.abs(dx*Math.cos(a)+dz*Math.sin(a))<c.w/2+pad&&Math.abs(-dx*Math.sin(a)+dz*Math.cos(a))<c.d/2+pad}
 function blocked(x,z){for(const c of colliders)if(!hiddenSites.has(c.site)&&within(c,x,z,.35))return true;for(const r of models){const w=r.water;if(!w||hiddenSites.has(r.site.id))continue;const dx=x-w.x,dz=z-w.z,d=Math.hypot(dx,dz);if(d>w.inner&&d<w.r&&!(Math.abs(dx)<9.3&&dz<0)&&!(Math.abs(dz)<7.3&&dx>0))return true}return false}
 function surface(x,z,foot=0){let y=city.ground(x,z)||0;for(const g of grounds)if(!hiddenSites.has(g.site)&&within(g,x,z))y=Math.max(y,g.y);const r=models.find(r=>r.canopy);if(r){const dx=x-r.group.position.x,dz=z-r.group.position.z,d=Math.hypot(dx,dz);if(d>=181&&d<=190)y=r.group.position.y+.08;if(d>=19&&d<=29&&foot>r.group.position.y+13.7)y=r.group.position.y+14.7;if(d>20.5&&d<25.5){let a=Math.atan2(dz,dx);if(a<0)a+=2*PI;for(let k=0;k<2;k++){const h=r.group.position.y+.4+(a+2*PI*k)/(2.4*PI)*14.2;if(h<=r.group.position.y+14.7&&Math.abs(h-foot)<1)y=h}}}return y}
 return {root,models,colliders,grounds,publicSpaces,buildingCount,preparedThemes:preparedArchitecture?.themes,blocked,surface,setSiteFilter(predicate){hiddenSites.clear();if(predicate)for(const record of models)if(!predicate(record))hiddenSites.add(record.site.id);},setCutaway(show){canopy.forEach(o=>o.visible=!show)},batch,tower,register};
}
