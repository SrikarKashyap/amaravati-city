import * as T from 'three';
const palettes=new WeakMap();
function finishes(m){if(!palettes.has(m))palettes.set(m,{cream:new T.MeshStandardMaterial({color:0xd4cdbb,roughness:.85}),brown:new T.MeshStandardMaterial({color:0x776b58,roughness:.85}),ochre:new T.MeshStandardMaterial({color:0xae936f,roughness:.8}),glass:new T.MeshStandardMaterial({color:0x40565b,roughness:.35}),rail:new T.MeshStandardMaterial({color:0x87918b,roughness:.5})});return palettes.get(m);}

// APCRDA's labelled NGO/AIS/GO-I/MLA elevations, and ARCOP's VIP portfolio.
// Campus positions and collision envelopes are retained by the caller.
export function governmentApartment(b,m,x,z,w,d,h,{mobile=false}={}){
 const id=b.site.id,type=id==='agc-d-05c'?'ais':['agc-d-11b','agc-d-16b'].includes(id)?'mla':id.startsWith('agc-g-')?'ngo':id.startsWith('agc-h-')&&id!=='agc-h-03b'?'go':null;
 if(!type)return false;
 const p=finishes(m),stilt=2.8,skin=.12;
 b.box(x,0,z,w+.6,.25,d+.6,m.stone);
 // Recessed circulation spine, with projecting bedroom/balcony bays.
 b.box(x,stilt,z,w*.22,h-stilt,d*.83,p.brown);
 for(const side of[-1,1])b.box(x+side*w*.29,stilt,z,w*.38,h-stilt,d,p.cream);
 for(const xx of[-.4,-.1,.1,.4])for(const zz of[-.4,.4])b.box(x+xx*w,.25,z+zz*d,.55,stilt-.25,.55,p.cream);
 for(const side of[-1,1]){
  const front=z+side*(d/2+.04);
  for(let y=stilt+.8;y<h-1;y+=3.2){
   for(const bay of[-1,1]){
    const bx=x+bay*w*.28,bw=w*.32;
    b.box(bx,y,front,bw-1.3,1.95,skin,p.glass);
    const deep=type==='mla'?1.3:type==='ais'?.85:.6;
    b.box(bx,y-.35,front+side*deep,bw+.5,.19,deep*2,p.cream);
    b.box(bx,y-.12,front+side*(deep*2-.08),bw,.85,.1,p.rail);
    if(type==='mla')b.box(x+bay*(w/2+.35),y-.35,z+side*d*.3,.8,.19,d*.43,p.cream);
   }
   b.box(x,y,front-side*d*.075,w*.12,1.7,.12,p.glass);
  }
  const columns=type==='mla'?[-.06,.06,.42]:[-.45,-.12,.12,.45];
  for(const q of columns)b.box(x+q*w,stilt,front+side*.22,type==='mla'?.65:.85,h-stilt+.6,.7,type==='ais'?p.ochre:p.brown);
  if(type==='ngo'||type==='go')for(const bay of[-1,1]){
   b.box(x+bay*w*.28,h,front-side*.6,w*.4,.45,3.8,p.brown);
   b.box(x+bay*w*.28-w*.17,stilt,front,.65,h-stilt,1.6,p.brown);
   b.box(x+bay*w*.28+w*.17,stilt,front,.65,h-stilt,1.6,p.brown);
  }
 }
 for(const side of[-1,1])for(let y=stilt+1;y<h-1;y+=3.2)for(const zz of[-.3,0,.3])b.box(x+side*(w/2+.02),y,z+zz*d,.12,1.8,2.1,p.glass);
 b.box(x,h,z,w+.9,.45,d+1,p.cream);b.box(x,h+.45,z,w*.23,1.9,d*.25,p.brown);
 if(type==='mla'){for(const side of[-1,1])b.box(x+side*w*.28,h+1.9,z,w*.4,.3,d+3,p.cream);}
 if(type==='ais')for(const side of[-1,1]){
  const cx=x+side*w*.28,zz=z-d/2-.45;
  b.beam([cx-w*.19,h+.6,zz],[cx,h+3.3,zz],.3,p.ochre);b.beam([cx,h+3.3,zz],[cx+w*.19,h+.6,zz],.3,p.ochre);
 }
 b.box(x,3,z-d/2-1.2,5,.22,3,p.cream);
 return true;
}

export function governmentBungalow(b,m,x,z){
 const p=finishes(m);
 b.box(x,.15,z,21,.35,23,m.stone);b.box(x,.5,z,21,4,19,p.cream);b.box(x-4,4.5,z+1,13,3.7,15,p.cream);
 b.box(x+6,4.5,z,7,.3,20,p.cream);b.box(x,8.2,z,22,.35,22,p.cream);
 // Deep entrance portico, carport, wood screen and open upper pergola.
 b.box(x,1.1,z-9.7,11,2.9,.12,p.glass);b.box(x+7,1.1,z-9.7,3,2.9,.12,p.brown);
 b.box(x-6,1,z-12,6,3,.4,p.brown);b.box(x,4.3,z-12,22,.4,7,p.cream);
 for(const xx of[-9,2,10])b.box(x+xx,.5,z-14.5,.35,4,.35,p.cream);
 b.box(x+6,.5,z-7,7,3.8,.12,p.glass);b.box(x-4,5,z-7.55,10,2.5,.12,p.glass);
 for(let q=-9;q<=2;q+=1.8)b.box(x+q,8.6,z+1,.16,.2,18,p.brown);
 for(let q=-10;q<-6;q+=.45)b.box(x+q,.5,z-9.8,.18,3.8,.2,p.brown);
 b.box(x+6,4.8,z-3,6,.55,1.2,m.leaf);b.box(x,.1,z-15,14,.2,8,m.stone);
}
