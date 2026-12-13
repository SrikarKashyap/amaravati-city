import {buildReferenceBuilding} from './reference-buildings.js';
import {buildLokBhavan} from './lok-bhavan.js';
import * as T from 'three';
import {buildDhyanaBuddha} from './dhyana-buddha.js';

const palettes=new WeakMap();
function palette(m){
 if(palettes.has(m))return palettes.get(m);
 const make=(base,color,roughness=.7)=>{const p=m[base].clone();p.map=null;p.color.setHex(color);p.roughness=roughness;return p;};
 const p={sand:make('concrete',0xc5b49a),cream:make('concrete',0xd8d5c9),copper:make('concrete',0xb66b4e),brick:make('concrete',0x9a6049),dark:make('concrete',0x344449),glass:make('glass',0x41636d,.27),bronze:make('silver',0x8d7959,.45),green:make('concrete',0x4b6747),roof:make('concrete',0x667274),wood:make('wood',0x8d7350)};
 palettes.set(m,p);return p;
}

// Reference-led models use published programme dimensions where known. Unpublished
// building arrangements are stored as interpretations in the project evidence.
export function buildProjectDesign(source,site,m,{mobile=false}={}){
 if(site.id==='governor-complex')return buildLokBhavan(source,site,m,{mobile});
 const p=palette(m),kind=site.modelKind,layout=site.modelLayout||{},W=layout.width||220,D=layout.depth||220;
 const fit=site.modelFit||{width:W,depth:D,offset:[0,0]},sx=fit.width/W,sz=fit.depth/D,ox=fit.offset?.[0]||0,oz=fit.offset?.[1]||0;
 const angle=fit.angle||0,ca=Math.cos(angle),sa=Math.sin(angle);
 const point=(x,z)=>[ox+x*sx*ca-z*sz*sa,oz+x*sx*sa+z*sz*ca];
 if(mobile)for(const material of Object.values(p))material.side=T.DoubleSide;
 const add=(g,mat)=>{g.scale(sx,1,sz);g.rotateY(-angle);g.translate(ox,0,oz);source.add(g,mat)};
 const b={box:(x,y,z,w,h,d,mat)=>{let g;if(mobile&&d<=.2&&h>.4){g=new T.PlaneGeometry(w,h);}else if(mobile&&w<=.2&&h>.4){g=new T.PlaneGeometry(d,h);g.rotateY(Math.PI/2);}else g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);add(g,mat)},cylinder:(x,y,z,r,h,mat,rt=r,n=24)=>{const g=new T.CylinderGeometry(rt,r,h,n);g.translate(x,y+h/2,z);add(g,mat)},beam:(a,c,r,mat)=>{const pa=point(a[0],a[2]),pc=point(c[0],c[2]);source.beam([pa[0],a[1],pa[1]],[pc[0],c[1],pc[1]],r*Math.min(sx,sz),mat)},add,collider:(x,z,w,d)=>{const q=point(x,z);source.collider(q[0],q[1],w*sx,d*sz,angle)},floor:(x,z,w,d,y)=>{const q=point(x,z);source.floor(q[0],q[1],w*sx,d*sz,y,angle)}};

 let structures=0,maxHeight=0;const projectTrees=[];if(!site.world)b.box(0,-.3,0,W*1.04,.2,D*1.04,m.grass);
 function block(x,z,w,d,floors,color=p.sand,{floorHeight=3.6,balconies=false,fins=false}={}){
  const h=floors*floorHeight;maxHeight=Math.max(maxHeight,h+2);structures++;
  b.box(x,0,z,w,h,d,color);b.box(x,h,z,w+.7,.35,d+.7,p.roof);
  for(let f=0;f<floors;f++)for(const side of[-1,1]){
   const y=f*floorHeight+.9;
   b.box(x,y,z+side*(d/2+.03),w-1.5,1.8,.12,p.glass);
   b.box(x+side*(w/2+.03),y,z,.12,1.8,d-1.5,p.glass);
   if(balconies){b.box(x,y-.7,z+side*(d/2+.8),w+.4,.22,1.8,p.cream);b.box(x,y-.45,z+side*(d/2+1.6),w,1,.15,color);}
  }
  const step=mobile?7:4.6;
  for(const side of[-1,1])for(let xx=-w/2+2;xx<w/2;xx+=step)b.box(x+xx,0,z+side*(d/2+.16),fins?.5:.22,h,fins?1.1:.4,color);
  b.box(x,h+.4,z,w*.22,1.2,d*.2,p.dark);b.collider(x,z,w,d);
  return h;
 }
 function path(x,z,w,d){b.box(x,.12,z,w,.09,d,m.stone);b.floor(x,z,w,d,.21);}
 function entry(x,z,w=18,d=8,y=4.4){b.box(x,y,z,w,.3,d,p.bronze);for(const side of[-1,1])b.box(x+side*(w/2-1),.2,z-d/2+1,.2,y,.2,p.bronze);}
 function planter(x,z,w=6,d=3){b.box(x,.15,z,w,.65,d,p.sand);b.box(x,.8,z,w-.5,.3,d-.5,p.green);}
 function tree(x,z){if(site.world){const q=point(x,z);projectTrees.push({x:source.group.position.x+q[0],z:source.group.position.z+q[1],y:source.group.position.y,scale:1.25,angle:(x+z)*.17,species:projectTrees.length%3?'broadleaf':'jacaranda',crownScale:1});return;}b.cylinder(x,.2,z,.18,4,p.wood,.14,8);const g=new T.SphereGeometry(2.6,mobile?7:10,5);g.scale(1,1.2,.9);g.translate(x,5,z);b.add(g,p.green);}
 function court(x,z,w,d){path(x,z,w,d);for(const side of[-1,1]){for(let k=-w/2+6;k<w/2;k+=13){tree(x+k,z+side*(d/2-4));b.box(x+k,.25,z+side*(d/2-8),3.4,.5,.7,p.wood);}planter(x+side*(w/2-3),z,4,8);}}
 function parking(x,z,w,d){b.box(x,.12,z,w,.12,d,p.dark);for(let k=-w/2+2;k<w/2;k+=3)b.box(x+k,.25,z,.08,.02,d-1,m.ivory);}
 function residence(x,z,w,d,floors,tone=p.cream){
  const h=floors*3.2;structures++;maxHeight=Math.max(maxHeight,h+2);b.box(x,0,z,w,h,d,tone);b.box(x,h,z,w+.5,.35,d+.5,p.roof);b.collider(x,z,w,d);
  for(const side of[-1,1]){
   for(let xx=-w/2+2.5;xx<w/2-1;xx+=4.3)for(let f=0;f<floors;f++){
    const y=f*3.2+.85;b.box(x+xx,y,z+side*(d/2+.03),1.4,1.65,.1,p.glass);
    if(!mobile)b.box(x+xx,y+1.7,z+side*(d/2+.25),1.8,.14,.65,tone);
    if(Math.abs(xx)>w*.23){b.box(x+xx,y-.65,z+side*(d/2+.65),2.8,.18,1.4,tone);b.box(x+xx,y-.47,z+side*(d/2+1.25),2.8,.85,.14,p.sand);}
   }
   for(let zz=-d/2+3;zz<d/2-1;zz+=4.8)for(let f=0;f<floors;f++)b.box(x+side*(w/2+.03),f*3.2+.85,z+zz,.1,1.65,1.4,p.glass);
   b.box(x,0,z+side*(d/2+.2),4.2,h+1,.5,p.copper);
  }
  b.box(x,h+.35,z,w*.25,1.8,d*.22,p.sand);entry(x,z-d/2-2,9,5,3.2);
 }
 function pool(x,z,w,d,base=0){b.box(x,base+.2,z,w+1,.25,d+1,p.sand);b.box(x,base+.47,z,w,.05,d,m.water);b.collider(x,z,w,d);}
 function amphitheatre(x,z,r=20){for(let i=0;i<7;i++){const g=new T.RingGeometry(r*.35+i*2,r*.35+i*2+1.7,mobile?32:56,1,0,Math.PI);g.rotateX(-Math.PI/2);g.translate(x,.4+i*.35,z);b.add(g,p.sand);}path(x,z-5,r*.8,8);}
 function arc(x,z,r,width,height,depth,mat=p.cream){
  const points=[];for(let i=0;i<=32;i++){const a=i/32*Math.PI;points.push(new T.Vector3(x+Math.cos(a)*r,Math.sin(a)*height,z));}
  for(let i=0;i<32;i++)b.beam(points[i].toArray(),points[i+1].toArray(),width/2,mat);
  b.box(x-r,height*.02,z,width,height*.02,depth,mat);
 }
 function slopedRoof(x,z,w,d,low,high){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([x-w/2,high,z-d/2,x+w/2,low,z-d/2,x+w/2,low,z+d/2,x-w/2,high,z+d/2],3));g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals();b.add(g,p.roof);}

 const referenceDesign=buildReferenceBuilding(b,site,p,m,{mobile},{block,path,court,parking,entry,tree});
 if(referenceDesign){source.floor(ox,oz,fit.width,fit.depth,.15,angle);const en=point(0,-D*.46);return {...referenceDesign,projectTrees,entrance:[source.group.position.x+en[0],source.group.position.z+en[1]],radius:Math.max(fit.width,fit.depth)*.55};}
 if(kind==='dhyana-buddha'){const result=buildDhyanaBuddha({...b,group:source.group},m,{mobile}),entry=point(0,-38);return {...result,entrance:[source.group.position.x+entry[0],source.group.position.z+entry[1]],radius:68};}
 if(kind==='central-offices-reference'){
  // PIB, 10 June 2026: connected parking podium, G+13 and G+10 office blocks.
  const podium=13;for(const z of[-50,50])block(0,z,108,72,3,p.copper,{floorHeight:4.3,fins:true});
  for(const [x,z,w,d,f]of[[-22,-50,59,62,11],[22,50,59,62,8]]){
   const h=podium+f*4.3;b.box(x,podium,z,w,h-podium,d,p.glass);structures++;maxHeight=Math.max(maxHeight,h+4);
   for(let y=podium;y<h;y+=4.3)b.box(x,y,z,w+.2,.24,d+.2,p.cream);
   for(const side of[-1,1]){for(let xx=-w/2;xx<=w/2;xx+=w/5)b.box(x+xx,podium,z+side*(d/2+.3),1.15,h-podium,.9,p.copper);for(let zz=-d/2;zz<=d/2;zz+=d/4)b.box(x+side*(w/2+.3),podium,z+zz,.9,h-podium,1.15,p.copper);}
   b.box(x,h+3,z,w+8,.4,d+8,p.dark);for(const side of[-1,1])b.box(x+side*(w/2-2),h,z, .45,3,d,p.bronze);b.collider(x,z,w,d);
   for(const side of[-1,1])planter(x+side*(w/2-4),z,5,10);
  }
  entry(0,-82,30,12,5);path(0,-86,44,12);for(const s of[-1,1])tree(s*45,-85);
 }else if(kind==='gpra-reference'){
  const locations=[[-68,-117,20],[-10,-117,18],[53,-117,17],[-68,-46,19],[54,-46,17],[-68,24,20],[54,24,18],[-68,96,17],[-10,96,16],[54,96,19],[1,25,17]];
  for(const[x,z,f]of locations)residence(x,z,34,44,f,p.cream);
  block(0,-45,30,22,2,p.sand);court(0,-74,40,18);path(0,0,8,280);path(0,61,180,6);parking(0,143,175,12);entry(0,-146,22,9);for(const side of[-1,1])for(let z=-130;z<140;z+=25)tree(side*99,z);for(const x of[-35,27])for(const z of[-82,-8,62])tree(x,z);
 }else if(kind==='hospital-eye'){
  block(-48,-20,42,74,8,p.cream,{fins:true});block(47,-20,42,74,8,p.sand,{fins:true});block(0,39,140,30,7,p.cream);block(0,-61,57,24,3,p.copper);court(0,-10,42,65);entry(0,-82,32,12);path(0,-91,12,21);parking(0,85,140,19);pool(0,-42,20,7);
 }else if(kind==='hospital-cancer'){
  block(0,-35,128,44,3,p.sand);block(-40,12,37,73,10,p.cream,{fins:true});block(40,12,37,73,10,p.sand,{fins:true});block(0,52,106,27,6,p.copper);court(0,5,34,55);entry(0,-65,37,12,6);parking(0,90,170,18);block(-88,15,28,42,2,p.cream);block(88,15,28,42,2,p.cream);path(0,-84,8,25);
 }else if(kind==='hospital-general'){
  block(0,0,152,26,3,p.sand,{fins:true});block(-5,1,140,24,13,p.cream,{fins:true});b.box(-5,0,-11.4,14,46.8,.5,p.glass);entry(0,-14,28,6,5);path(0,-17,45,3);parking(0,16,145,4);maxHeight=49;
 }else if(kind==='hotel-crowne'){
  block(0,0,79,55,3,p.sand);block(-8,9,58,26,12,p.cream,{balconies:true});block(22,-18,24,30,6,p.copper,{fins:true});entry(0,-34,29,12,5);pool(-20,-8,24,9,11.2);court(0,49,94,18);parking(0,-52,85,12);
 }else if(kind==='hotel-doubletree'){
  block(0,0,92,54,3,p.sand);block(-22,8,33,32,17,p.bronze,{balconies:true});block(23,8,32,32,14,p.cream,{balconies:true});b.box(-22,0,-9,9,61,1,p.copper);pool(11,-12,27,10,11.2);entry(0,-35,36,12,5);court(0,50,105,23);parking(0,-54,100,13);
 }else if(kind==='hotel-courtyard'){
  block(0,0,79,54,2,p.sand);block(-24,6,26,32,10,p.cream,{balconies:true});block(24,6,26,32,10,p.copper,{balconies:true});pool(0,8,14,24,7.6);block(0,-23,68,20,3,p.dark);entry(0,-36,28,10,5);court(0,43,85,16);parking(0,-52,82,12);
 }else if(kind==='school-bedford'||kind==='school-basil'){
  const brick=kind==='school-bedford'?p.brick:p.wood;
  block(-55,0,24,83,3,brick,{fins:true});block(55,0,24,83,3,brick,{fins:true});block(0,-42,132,23,3,p.cream,{floorHeight:3.3});block(0,43,132,23,2,brick);court(0,0,75,65);entry(0,-60,27,8);b.cylinder(0,12,-42,5,4,p.dark,5,24);path(0,79,100,36);for(const s of[-1,1])tree(s*43,80);parking(0,-82,140,14);
 }else if(kind==='sanghamam-campus'){
  block(-77,-47,82,68,5,p.sand,{fins:true});block(-77,-47,40,41,6,p.cream);block(43,-50,104,62,3,p.copper,{fins:true});slopedRoof(43,-50,110,68,12,21);block(84,45,35,84,4,p.cream,{fins:true});block(-69,52,65,35,3,p.copper);block(-2,95,100,24,5,p.sand,{balconies:true});court(0,15,105,60);pool(-5,0,55,10);amphitheatre(-27,53,28);path(0,-108,240,12);for(let x=-100;x<=100;x+=22)tree(x,-105);entry(-75,-91,31,12,6);entry(43,-91,40,12,6);parking(0,-132,210,18);maxHeight=26;
 }else if(kind==='convention-reference'){
  // APIIC November 2026 concept: white entrance arch and glazed, rising wings.
  block(0,9,125,66,3,p.glass,{floorHeight:5});
  for(const side of[-1,1]){slopedRoof(side*40,10,48,72,15+(side<0?7:0),15+(side>0?7:0));for(let x=20;x<63;x+=6)b.box(side*x,0,-24,.5,15+(x-20)/6,.6,p.cream);}
  arc(0,-28,19,2.2,22,3);entry(0,-33,23,12,6);court(0,-49,140,24);parking(0,62,135,16);maxHeight=24;
 }else if(['university-bits','university-quantum','university-xlri','university-medical'].includes(kind)){
  const tone=kind==='university-xlri'?p.brick:kind==='university-bits'?p.copper:p.dark;
  for(const [x,z]of[[-95,-55],[-95,45],[95,-55],[95,45]]){block(x,z,60,60,4,tone,{fins:true});b.box(x,0,z,34,.3,34,m.grass);}
  block(0,-108,100,29,3,p.cream,{fins:true});block(-103,130,43,54,8,p.sand,{balconies:true});block(-44,130,43,54,7,p.cream,{balconies:true});block(103,130,43,54,8,p.sand,{balconies:true});block(44,130,43,54,7,p.cream,{balconies:true});
  court(0,-4,85,160);amphitheatre(0,63,22);b.cylinder(0,-.1,-41,18,5,p.cream,18,40);b.cylinder(0,4.9,-41,18,.45,p.roof,18,40);structures++;entry(0,-135,44,12,7);parking(0,-158,180,15);path(0,102,285,8);for(let x=-125;x<=125;x+=25)tree(x,102);maxHeight=32;
 }else if(kind==='bank-kvb'){
  block(0,0,32,26,5,p.sand,{fins:true});b.box(-9,0,-13.6,8,18,1,p.copper);entry(0,-18,20,7);court(0,24,43,11);parking(0,-29,43,8);
 }else if(kind==='housing-sbi'){
  for(const[x,z,f]of[[-44,-30,10],[43,-30,12],[-44,42,10],[43,42,12]])residence(x,z,29,38,f,p.sand);court(0,0,43,100);block(0,-65,32,20,2,p.copper);parking(0,82,130,12);entry(0,-83,27,9);
 }else if(kind==='energy-station'){
  path(0,0,100,90);b.box(0,6.5,-4,70,.6,35,p.dark);for(const x of[-27,0,27])for(const z of[-15,8]){b.box(x,0,z,.5,6.5,.5,p.silver||m.silver);b.box(x,0,z,1.1,1.8,.7,p.cream);b.box(x,1,z-.4,.7,.6,.1,p.dark);}
  block(0,32,64,15,1,p.sand);for(let x=-36;x<=36;x+=12){b.box(x,.1,-35,3,.2,8,p.green);b.box(x,0,-39,.8,1.8,.5,p.dark);}structures++;maxHeight=8;
 }else if(kind==='railway-conventional'){
  for(const z of[-30,0,30]){path(0,z,180,9);b.box(0,7,z,175,.3,12,p.roof);for(let x=-75;x<=75;x+=25)b.box(x,0,z,.25,7,.25,p.bronze);for(const side of[-1,1])for(const dz of[-7,-6])b.box(0,.25,z+side*Math.abs(dz),200,.2,.16,m.silver);}
  block(0,-62,110,32,2,p.sand,{fins:true});entry(0,-84,45,15,6);path(0,-93,160,15);structures+=3;maxHeight=12;
 }else if(kind==='bridge-e3'){
  // Dimensional study of the published 110m steel bridge, not a surveyed placement.
  b.box(0,9,0,28,1,110,p.dark);for(const side of[-1,1])for(let z=-55;z<55;z+=11){b.beam([side*15,10,z],[side*15,19,z+11],.35,m.silver);b.beam([side*15,19,z],[side*15,10,z+11],.35,m.silver);b.beam([side*15,19,z],[side*15,19,z+11],.35,m.silver);}for(const z of[-55,0,55])for(const side of[-1,1])b.box(side*10,0,z,2.3,9,4,p.sand);for(const x of[-8,-3,3,8])for(let z=-52;z<52;z+=8)b.box(x,10.02,z,.15,.03,3.5,m.ivory);structures++;maxHeight=20;
 }else if(kind==='temple-expansion'){
  function gopuram(x,z,w,levels,turn=false){
   const depth=w*.52,baseHeight=5;
   for(const side of[-1,1])b.box(x+side*w*.34,0,z,w*.28,baseHeight,depth,p.sand);
   b.box(x,baseHeight,z,w,.7,depth+1.5,p.cream);
   for(let j=0;j<levels;j++){
    const ww=w*(1-j*.105),dd=depth*(1-j*.1),y=baseHeight+.7+j*2.6;
    b.box(x,y,z,ww,2.05,dd,p.sand);b.box(x,y+2.05,z,ww+1,.4,dd+1,p.cream);
    for(const side of[-1,1])for(let k=-3;k<=3;k++){
     b.box(x+k*ww/8,y+.45,z+side*(dd/2+.12),.7,1.25,.45,p.cream);
     b.cylinder(x+k*ww/8,y+1.72,z+side*(dd/2+.12),.35,.35,p.sand,.05,6);
    }
   }
   const top=baseHeight+.7+levels*2.6;b.box(x,top,z,w*.32,.7,depth*.3,p.cream);
   for(let k=-2;k<=2;k++)b.cylinder(x+k*w*.065,top+.7,z,.35,1,p.bronze,.1,8);
   b.collider(x,z,w,depth);structures++;maxHeight=Math.max(maxHeight,top+2);
  }
  function mandapam(x,z,w,d){
   b.box(x,.1,z,w,.65,d,p.sand);b.box(x,5,z,w+1,.7,d+1,p.cream);
   for(let xx=-w/2+2;xx<w/2;xx+=5)for(const side of[-1,1]){b.cylinder(x+xx,.75,z+side*(d/2-2),.48,4.25,p.sand,.4,10);b.box(x+xx,4.6,z+side*(d/2-2),1.4,.4,1.4,p.cream);}
   const roof=new T.CylinderGeometry(.6,1,3,4,1);roof.rotateY(Math.PI/4);roof.scale(w*.7,1,d*.7);roof.translate(x,7.1,z);b.add(roof,p.sand);b.collider(x,z,w,d);structures++;maxHeight=Math.max(maxHeight,9);
  }
  for(const side of[-1,1]){
   for(const sign of[-1,1])b.box(sign*77,0,side*135,126,4,2,p.sand);
   for(const sign of[-1,1])b.box(side*140,0,sign*76,2,4,118,p.sand);
   gopuram(0,side*135,29,side<0?7:5);gopuram(side*140,0,24,5);
   for(let k=-115;k<=115;k+=10){if(Math.abs(k)<20)continue;b.cylinder(k,0,side*126,.42,4.8,p.sand,.42,10);b.box(k,4.8,side*126,10.3,.5,9,p.cream);b.cylinder(side*130,0,k,.42,4.8,p.sand,.42,10);b.box(side*130,4.8,k,9,.5,10.3,p.cream);}
  }
  // Existing sanctum and its inner enclosure remain the centre of the expansion.
  for(const side of[-1,1]){b.box(side*29,0,8,1.2,3,70,p.sand);b.box(0,0,8+side*35,58,3,1.2,p.sand);}
  mandapam(0,-12,32,32);b.box(0,0,16,17,9,19,p.sand);
  for(let j=0;j<5;j++){const size=18-j*2.5;b.box(0,9+j*1.7,16,size,1.4,size,p.bronze);b.box(0,10.4+j*1.7,16,size+.6,.25,size+.6,p.sand);}
  b.cylinder(0,17.5,16,1.1,2,p.bronze,.2,12);b.cylinder(0,.4,-52,.25,12,p.bronze,.18,12);
  for(const[x,z]of[[-73,-45],[73,-45],[-72,58]])mandapam(x,z,43,29);
  mandapam(-75,99,24,20);pool(72,67,60,40);for(let j=0;j<4;j++){b.box(72,.25+j*.25,43-j,64+j*2,.25,1,p.sand);b.box(72,.25+j*.25,91+j,64+j*2,.25,1,p.sand);}
  path(0,0,12,250);path(0,0,260,10);entry(0,-157,45,10,5);
  for(const side of[-1,1])for(let k=-100;k<=100;k+=25)tree(k,side*157);

 }else return null;
 source.floor(ox,oz,fit.width,fit.depth,.15,angle);
 const en=point(0,-D*.46);
 return {height:maxHeight,structures,projectTrees,entrance:[source.group.position.x+en[0],source.group.position.z+en[1]],radius:Math.max(fit.width,fit.depth)*.55};
}
