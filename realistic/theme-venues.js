import * as T from 'three';

const PI=Math.PI;
export function buildThemeVenues(scene,city,architecture,m,planning,definitions,{mobile=false,preparedThemes=null}={}){
 if(preparedThemes){const previous=city.omitBuilding;city.omitBuilding=(key,index,x,z)=>!city.confirmedBuildingsOnly&&preparedThemes.reserves.some(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)||previous(key,index,x,z);return preparedThemes;}
 const records=[],reserves=[],trees=[];
 const mat=(color,roughness=.75)=>new T.MeshStandardMaterial({color,roughness});
 const turf=mat(0x447448),track=mat(0x9c5446),blue=mat(0x416f86),ochre=mat(0xc8ac77),rose=mat(0xb48c75),white=mat(0xe4e7df),paving=m.stone;
 const paint=mat(0xeeeade);paint.polygonOffset=true;paint.polygonOffsetFactor=-1;paint.polygonOffsetUnits=-2;
 const glass=m.glass.clone();glass.map=null;glass.color.set(0x658e98);glass.roughness=.23;
 const candidateTrees=planning.layout?.trees||[];
 const contextOmit=city.omitBuilding;
 for(const definition of definitions.venues){
  const {id,kind,name,w,d,height,district,description}=definition,[x,z]=definition.world;
  const site={id,name,world:[x,z],bounds:definition.bounds,kind:'district-amenity',district,category:category(district),description,status:'planned'};
  const b=architecture.batch(name,site,x,z),base=.35;
  b.box(0,-4,0,w,4.3,d,paving);b.floor(0,0,w,d,.3);
  const reserve={x,z,w:w+10,d:d+10,id};reserves.push(reserve);architecture.publicSpaces.push({...reserve,noTrees:false});
  const add=(geometry,material)=>b.add(geometry,material);
  function disc(px,pz,rx,rz,y,material,segments=mobile?64:112){const g=new T.CircleGeometry(1,segments);g.rotateX(-PI/2);g.scale(rx,1,rz);g.translate(px,y,pz);add(g,material);}
  function ellipseRing(rx,rz,width,y,material,segments=mobile?80:144,aisles=false){
   const positions=[],indices=[];
   for(let i=0;i<=segments;i++){const a=i/segments*PI*2;for(const delta of[0,width])positions.push((rx+delta)*Math.cos(a),y,(rz+delta)*Math.sin(a));}
   for(let i=0;i<segments;i++){if(aisles&&Math.abs(Math.cos((i+.5)/segments*PI*2))<.065)continue;indices.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();add(g,material);
  }
  function roofVault(px,pz,width,depth,y,rise){
   const positions=[],indices=[],segments=mobile?16:30;
   for(let i=0;i<=segments;i++){const t=i/segments,xx=(t-.5)*width,yy=y+Math.sin(t*PI)*rise;for(const zz of[-depth/2,depth/2])positions.push(px+xx,yy,pz+zz);}
   for(let i=0;i<segments;i++)indices.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();add(g,m.ivory);
   for(let i=0;i<=8;i++){const xx=(i/8-.5)*width,yy=y+Math.sin(i/8*PI)*rise;for(const side of[-1,1])b.beam([px+xx,base,pz+side*depth/2],[px+xx,yy,pz+side*depth/2],.32,m.silver);}
  }
  function block(px,pz,bw,bd,floors=4,color=m.concrete){
   const h=floors*3.8;b.box(px,base,pz,bw,h,bd,color);b.box(px,base+h,pz,bw+1,.5,bd+1,white);
   for(let floor=0;floor<floors;floor++)for(const side of[-1,1]){
    const y=base+floor*3.8+1;b.box(px,y,pz+side*(bd/2+.04),bw-2,2,.1,glass);b.box(px+side*(bw/2+.04),y,pz,.1,2,bd-2,glass);
    b.box(px,y-.3,pz+side*(bd/2+.6),bw+.5,.2,1.5,white);
   }
   for(const side of[-1,1])for(let xx=-bw/2+3;xx<bw/2;xx+=5.5)b.box(px+xx,.5,pz+side*(bd/2+.2),.22,h-.2,.45,white);
   b.box(px,base+h+.5,pz,bw*.22,2,bd*.25,m.dark);b.box(px,4,pz-bd/2-3,bw*.45,.3,7,m.ivory);
   b.collider(px,pz,bw,bd);
  }
  function colonnade(px,pz,bw,bd,h=6){
   b.box(px,base,pz,bw,.25,bd,paving);b.box(px,h,pz,bw+2,.45,bd+2,m.ivory);
   for(const side of[-1,1])for(let xx=-bw/2+2;xx<=bw/2-2;xx+=6)b.cylinder(px+xx,.5,pz+side*(bd/2-1),.3,h-.5,m.ivory,.3,10);
  }
  function pool(px,pz,pw,pd){
   b.box(px,.4,pz,pw+3,.25,pd+3,white);b.box(px,.68,pz,pw,.06,pd,m.water);b.collider(px,pz,pw,pd);
  }
  function avenue(px,pz,length,width=12){
   b.box(px,.36,pz,width,.08,length,paving);
   for(let zz=-length/2+8;zz<length/2;zz+=17)for(const side of[-1,1]){
    b.cylinder(px+side*(width/2+3),.4,pz+zz,.08,5,m.dark,.08,6);b.box(px+side*(width/2+3),5.4,pz+zz,.8,.12,.6,m.lamp);
    b.box(px+side*(width/2+1.4),.4,pz+zz+4,2,.45,.8,m.wood);
   }
  }
  function stadium(cricket){
   const rx=cricket?73:62,rz=cricket?80:93,rows=mobile?8:10;
   disc(0,0,cricket?71:60,cricket?76:100,.5,turf);
   for(let row=0;row<rows;row++){
    ellipseRing(rx+row*2.8,rz+row*2.8,2.8,1+row*.75,row%3===0?white:blue,undefined,true);
    ellipseRing(rx+row*2.8,rz+row*2.8,.18,1.43+row*.75,white,undefined,true);
   }
   for(const side of[-1,1])for(let row=0;row<rows;row++)for(let step=0;step<4;step++){const zz=side*(rz+row*2.8+step*.7),yy=1+row*.75+step*.1875;b.box(0,yy,zz,4,.18,.75,white);b.floor(0,zz,4,.75,yy+.18);}
   const outerX=rx+rows*2.8,outerZ=rz+rows*2.8;
   ellipseRing(outerX-5,outerZ-5,13,rows*.75+10,m.ivory);
   for(let i=0;i<36;i++){const a=i/36*2*PI,px=outerX*Math.cos(a),pz=outerZ*Math.sin(a);b.cylinder(px,.4,pz,.28,rows*.75+10,m.silver,.22,6);}
   for(const sx of[-1,1])for(const sz of[-1,1]){const xx=sx*(w/2-17),zz=sz*(d/2-20);b.cylinder(xx,.4,zz,.5,40,m.silver,.25,8);b.box(xx,40,zz,10,3,1.5,m.dark);for(let k=-2;k<=2;k++)b.box(xx+k*1.8,40,zz-1,1.2,1.8,.2,m.lamp);}
   if(cricket){
    b.box(0,.58,0,3.05,.07,20.12,ochre);
    for(const side of[-1,1]){b.box(0,.68,side*10.06,4,.03,.08,paint);for(const xx of[-.12,0,.12])b.cylinder(xx,.7,side*10.06,.025,.71,white,.025,6);}
    ellipseRing(66,71,.16,.6,paint);block(0,-outerZ-1,42,16,3);
   }else{
    runningTrack();b.box(0,.58,0,68,.05,105,turf);
    for(const side of[-1,1]){b.box(side*34,.69,0,.12,.04,105,paint);b.box(0,.69,side*52.5,68,.04,.12,paint);b.box(0,.69,side*36,40.3,.04,.12,paint);for(const xx of[-20.15,20.15])b.box(xx,.69,side*44.2,.12,.04,16.5,paint);b.beam([-3.66,.7,side*52.5],[-3.66,3.14,side*52.5],.05,white);b.beam([3.66,.7,side*52.5],[3.66,3.14,side*52.5],.05,white);b.beam([-3.66,3.14,side*52.5],[3.66,3.14,side*52.5],.05,white);}
    ellipseRing(9.15,9.15,.12,.7,paint);b.box(0,.69,0,68,.04,.12,paint);
   }
   // Public concourse is walkable; retain collision only on the raised seating bowl.
   for(let i=0;i<40;i++){const a=i/40*PI*2;if(Math.abs(Math.cos(a))<.14)continue;b.collider((rx+15)*Math.cos(a),(rz+15)*Math.sin(a),18,18);}
  }
  function runningTrack(){
   const straight=84.39,r=36.5,lanes=8,laneWidth=1.22;
   for(let lane=0;lane<lanes;lane++){
    const path=[],R=r+lane*laneWidth;
    for(let i=0;i<=48;i++){const a=i/48*PI;path.push([Math.cos(a)*R,straight/2+Math.sin(a)*R]);}
    for(let i=0;i<=48;i++){const a=PI+i/48*PI;path.push([Math.cos(a)*R,-straight/2+Math.sin(a)*R]);}
    const shape=new T.Shape(path.map(([x,z])=>new T.Vector2(x,-z))),inner=[];
    for(let i=0;i<=48;i++){const a=i/48*PI;inner.push([Math.cos(a)*(R+laneWidth),straight/2+Math.sin(a)*(R+laneWidth)]);}
    for(let i=0;i<=48;i++){const a=PI+i/48*PI;inner.push([Math.cos(a)*(R+laneWidth),-straight/2+Math.sin(a)*(R+laneWidth)]);}
    const outerShape=new T.Shape(inner.map(([x,z])=>new T.Vector2(x,-z)));outerShape.holes.push(new T.Path(path.map(([x,z])=>new T.Vector2(x,-z))));
    const g=new T.ShapeGeometry(outerShape);g.rotateX(-PI/2);g.translate(0,.63+lane*.001,0);add(g,track);
    const points=path.map(([x,z])=>new T.Vector3(x,.72,z));points.push(points[0].clone());add(new T.TubeGeometry(new T.CatmullRomCurve3(points),mobile?128:220,.045,3,false),paint);
   }
  }
  function temple(small=false){
   const gateZ=-d*.32,gateHeight=small?17:27;
   for(const side of[-1,1])b.box(side*9,.4,gateZ,6,7,10,ochre);
   for(let tier=0;tier<8;tier++){const tw=26-tier*2.4,td=13-tier*.9,y=7+tier*(gateHeight-7)/8;b.box(0,y,gateZ,tw,.9,td,ochre);b.box(0,y+.9,gateZ,tw-1.2,1.3,td-1,white);for(const side of[-1,1])for(let xx=-tw/2+2;xx<tw/2-1;xx+=3)b.cylinder(xx,y+1,gateZ+side*(td/2-.8),.35,1.15,ochre,.22,8);}
   for(let k=-3;k<=3;k++)b.cylinder(k*1.5,gateHeight+1,gateZ,.35,1.8,ochre,.12,8);
   colonnade(0,8,small?30:42,30,7);b.collider(0,8,small?30:42,30);
   for(const side of small?[0]:[-1,1]){const tx=side*20,tz=d*.21;b.box(tx,.4,tz,16,10,18,ochre);for(let tier=0;tier<7;tier++)b.box(tx,10+tier*1.55,tz,19-tier*2,1.1,20-tier*2,white);b.cylinder(tx,21,tz,.6,2.5,ochre,.05,10);b.collider(tx,tz,20,22);}
   for(const side of[-1,1]){colonnade(side*(w/2-13),0,14,d*.7,5);b.box(side*(w/2-5),.4,0,.7,3,d*.88,ochre);}
   avenue(0,-d*.2,d*.3,9);
  }
  function amphitheatre(){
   for(let row=0;row<10;row++){const g=new T.RingGeometry(19+row*2.7,21.7+row*2.7,mobile?40:72,1,.05*PI,.9*PI);g.rotateX(-PI/2);g.translate(0,.8+row*.42,-d*.16);add(g,row%2?white:paving);}
   b.box(0,1,-d*.24,33,1,18,m.wood);roofVault(0,-d*.29,43,25,8,5);avenue(0,d*.27,d*.4,15);
   for(const side of[-1,1]){block(side*w*.34,d*.13,22,32,2);colonnade(side*w*.32,d*.35,18,25,5);}
  }
  function hospital(research=false){
   block(-w*.23,-d*.1,w*.28,d*.40,research?7:10);block(w*.23,-d*.1,w*.28,d*.40,research?7:10);block(0,d*.21,w*.74,d*.18,3);
   colonnade(0,-d*.22,w*.2,14,5);pool(0,d*.38,w*.15,10);avenue(0,-d*.34,d*.22,15);
   const hy=(research?7:10)*3.8+1.1,hx=-w*.23,hz=-d*.1;disc(hx,hz,12,12,hy,blue);const ring=new T.RingGeometry(10.5,10.7,64);ring.rotateX(-PI/2);ring.translate(hx,hy+.05,hz);add(ring,paint);for(const side of[-1,1])b.box(hx+side*2.5,hy+.12,hz,.5,.05,8,paint);b.box(hx,hy+.12,hz,5.5,.05,.5,paint);
   b.box(w*.34,4,-d*.38,28,.35,10,rose);for(let i=0;i<3;i++){b.box(w*.25+i*8,.8,-d*.38,5.5,2.6,2.3,white);b.box(w*.25+i*8,2.5,-d*.38,3,.35,2.4,rose);}
  }
  function campus(variant){
   const floors=variant==='law'||variant==='university'?4:variant==='technology'?7:5;
   block(-w*.32,0,w*.20,d*.67,floors);block(w*.32,0,w*.20,d*.67,floors);block(0,d*.29,w*.5,d*.18,floors+1);
   colonnade(0,-d*.27,w*.5,15,6);b.box(0,.4,0,w*.35,.04,d*.35,turf);avenue(0,0,d*.5,8);
   for(const side of[-1,1])pool(side*w*.13,-d*.16,9,14);
  }
  function hall(variant){
   const bw=w*.62,bd=d*.48;
   block(-w*.35,d*.12,w*.16,d*.55,3);block(w*.35,d*.12,w*.16,d*.55,3);
   b.box(0,.4,d*.04,bw,14,bd,glass);roofVault(0,d*.04,bw+4,bd+4,14,variant==='convention'?11:5);b.collider(0,d*.04,bw,bd);
   colonnade(0,-d*.30,w*.6,12,6);avenue(0,-d*.37,d*.18,12);pool(-w*.25,-d*.30,13,13);pool(w*.25,-d*.30,13,13);
  }
  if(kind==='cricket'||kind==='athletics')stadium(kind==='cricket');
  else if(kind==='arena'){b.box(0,.4,0,w*.70,15,d*.65,glass);roofVault(0,0,w*.76,d*.70,15,12);colonnade(0,-d*.38,w*.50,15);b.collider(0,0,w*.70,d*.65);}
  else if(kind==='aquatics'){pool(-18,-8,25,50);pool(28,21,20,20);roofVault(-14,-8,65,82,12,6);for(let lane=0;lane<10;lane++)b.box(-29.25+lane*2.5,.8,-8,.07,.04,50,blue);for(let i=0;i<7;i++)b.box(-48+i*1.1,1+i*.5,-8,1.2,.4,65,white);block(0,d*.36,w*.7,20,2);}
  else if(kind==='temple'||kind==='temple-small')temple(kind==='temple-small');
  else if(kind==='concert'||kind==='promenade')amphitheatre();
  else if(kind==='hospital'||kind==='hospital-research')hospital(kind==='hospital-research');
  else if(['university','research','technology','law','courts'].includes(kind))campus(kind);
  else if(kind==='square'){
   for(const side of[-1,1]){block(side*w*.35,5,w*.16,d*.62,3);colonnade(side*w*.30,-d*.25,w*.12,20,6);}block(0,d*.32,w*.6,d*.2,3);pool(0,0,22,22);b.cylinder(0,1.3,0,2,2,m.concrete,2,16);const sculpture=new T.TorusGeometry(5,.4,8,48);sculpture.translate(0,7,0);add(sculpture,m.bronze);avenue(0,-d*.25,d*.35,16);
  }else if(kind==='studios'||kind==='fabrication'||kind==='datacentre'){
   for(const side of[-1,1]){b.box(side*w*.23,.4,d*.08,w*.36,13,d*.5,white);roofVault(side*w*.23,d*.08,w*.37,d*.51,13,3);b.collider(side*w*.23,d*.08,w*.36,d*.5);for(let i=-2;i<=2;i++)b.box(side*w*.23+i*6,17,d*.08,3,1.3,6,m.silver);}block(0,-d*.31,w*.70,d*.17,3);avenue(0,0,d*.60,10);
  }else if(kind==='exchange'){
   for(const side of[-1,1])block(side*w*.31,d*.12,w*.22,d*.32,13);hall('exchange');
  }else if(kind==='hotel'||kind==='resort'){
   block(-w*.25,d*.10,w*.25,d*.38,kind==='hotel'?12:7);block(w*.25,d*.10,w*.25,d*.38,kind==='hotel'?10:6);colonnade(0,-d*.18,w*.25,25,7);pool(0,d*.24,24,40);avenue(0,-d*.33,d*.22,14);
  }else if(kind==='wellness'){
   for(const sx of[-1,1])for(const sz of[-1,1]){block(sx*w*.25,sz*d*.24,w*.26,d*.25,2);colonnade(sx*w*.25,sz*d*.24,w*.27,d*.26,9);}pool(0,0,20,25);avenue(0,0,d*.75,7);
  }else hall(kind);
  // Grounded trees define campus edges, leaving sports surfaces and courtyards clear.
  for(let xx=-w/2+12;xx<w/2-10;xx+=20)for(const side of[-1,1])plant(xx,side*(d/2-9));
  for(let zz=-d/2+28;zz<d/2-25;zz+=22)for(const side of[-1,1])plant(side*(w/2-9),zz);
  function plant(px,pz){const X=x+px,Z=z+pz;trees.push({x:X,z:Z,y:city.ground(X,Z)||0,scale:1.05,angle:Math.abs(px+pz)%6.28,species:district==='media-city'?'jacaranda':kind==='resort'||kind==='hotel'?'palm':'broadleaf',crownScale:1,flowering:district==='media-city'});}
  b.finish();architecture.register(site,b.group,{height,radius:Math.max(w,d)*.55,entrance:[x,z-d/2-5],theme:true});records.push(architecture.models.at(-1));
 }
 const intersects=(b,r,pad=0)=>Math.abs(b.x-r.x)<(b.w+r.w)/2+pad&&Math.abs(b.z-r.z)<(b.d+r.d)/2+pad;
 if(planning.layout){planning.layout={...planning.layout,buildings:planning.layout.buildings.filter(b=>!reserves.some(r=>intersects(b,r,4))),trees:[...candidateTrees.filter(p=>!reserves.some(r=>Math.abs(p.x-r.x)<r.w/2+2&&Math.abs(p.z-r.z)<r.d/2+2)),...trees]};}
 city.omitBuilding=(key,index,x,z)=>!city.confirmedBuildingsOnly&&reserves.some(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)||contextOmit(key,index,x,z);
 return{records,reserves,trees,byDistrict:id=>records.filter(r=>r.site.district===id)};
}
function category(district){return {'sports-city':'Sports & recreation','media-city':'Arts & culture','health-city':'Health & wellness','knowledge-city':'Education & research','electronics-city':'Technology','finance-city':'Business & finance','justice-city':'Justice','government-city':'Government & civic','tourism-city':'Tourism & hospitality'}[district];}
