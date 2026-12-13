import * as T from 'three';

// Campus arrangement traced from the supplied site plan; mansion levels from
// the June 2025 front/rear elevation. The CRDA parcel is never resized or moved.
export function buildLokBhavan(source,site,m,{mobile=false}={}){
 const bounds=site.bounds,ox=(bounds[0]+bounds[2])/2-site.world[0],oz=(bounds[1]+bounds[3])/2-site.world[1];
 const sx=Math.min(1,(bounds[2]-bounds[0]-10)/344),sz=Math.min(1,(bounds[3]-bounds[1]-10)/124);
 const material=(color,roughness=.8)=>new T.MeshStandardMaterial({color,roughness});
 const wall=material(0xd6cbb5),trim=material(0xeee7d6),base=material(0xb3a791),roof=material(0x49545b),glass=material(0x364b50,.3),metal=material(0x77766b,.55),paving=material(0xc5bca8),hedge=material(0x546344),lawn=material(0x84916b),water=material(0x528b92,.3),drive=material(0x747573);
 const add=(g,mat)=>{g.scale(sx,1,sz);g.translate(ox,0,oz);source.add(g,mat);};
 const box=(x,y,z,w,h,d,mat=wall)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);add(g,mat);};
 const cylinder=(x,y,z,r,h,mat=trim,rt=r,n=mobile?12:20)=>{const g=new T.CylinderGeometry(rt,r,h,n);g.translate(x,y+h/2,z);add(g,mat);};
 const line=(a,b,r=.08,mat=trim)=>{const v=new T.Vector3(...b).sub(new T.Vector3(...a)),g=new T.CylinderGeometry(r,r,v.length(),5);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()));g.translate(...a.map((v,i)=>(v+b[i])/2));add(g,mat);};
 const collision=(x,z,w,d)=>source.collider(ox+x*sx,oz+z*sz,w*sx,d*sz);
 const disk=(x,z,rx,rz,mat,y=.25)=>{const g=new T.CircleGeometry(1,mobile?32:64);g.rotateX(-Math.PI/2);g.scale(rx,1,rz);g.translate(x,y,z);add(g,mat);};
 function hip(x,z,w,d,y,rise){
  const p=[[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,0,d/2],[-w/2,0,d/2],[-w*.32,rise,0],[w*.32,rise,0]],ids=[0,4,5,0,5,1,1,5,2,2,5,4,2,4,3,3,4,0];
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ids.flatMap(i=>[p[i][0]+x,p[i][1]+y,p[i][2]+z]),3));g.computeVertexNormals();add(g,roof);
  box(x,y-.18,z,w+.6,.3,d+.6,trim);line([x-w*.32,y+rise,z],[x+w*.32,y+rise,z],.1,metal);
 }
 function dome(x,z,r,y,rise,finial=2.4){
  const g=new T.SphereGeometry(1,mobile?32:48,12,0,Math.PI*2,0,Math.PI/2);g.scale(r,rise,r);g.translate(x,y,z);add(g,roof);
  cylinder(x,y-.5,z,r+.45,.6,trim,r+.15,48);
  for(let k=0;k<12;k++){const a=k/12*Math.PI*2,pts=[];for(let j=0;j<=12;j++){const t=j/12*Math.PI/2;pts.push(new T.Vector3(x+(r+.05)*Math.sin(t)*Math.cos(a),y+(rise+.04)*Math.cos(t),z+(r+.05)*Math.sin(t)*Math.sin(a)));}add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.12,4,false),trim);}
  cylinder(x,y+rise-.1,z,.8,.5,trim,.5);cylinder(x,y+rise+.4,z,.5,finial,metal,.03);
 }
 // Palace coordinates: u runs along the front elevation, v through its depth.
 function palace(cx,cz,{large=false,facing=1}={}){
  const P=(u,v)=>[cx+v*facing,cz+u],B=(u,y,v,w,h,d,mat)=>{const [x,z]=P(u,v);box(x,y,z,d,h,w,mat);};
  const width=large?78:74,depth=large?31:23;
  function wing(u,v,w,d){
   B(u,.35,v,w,2.05,d,base);B(u,2.4,v,w,9.8,d,wall);
   for(const y of[2.4,7.25,12.2])B(u,y,v,w+.7,.26,d+.7,trim);
   for(const side of[-1,1]){
    for(let q=-w/2+2.4;q<w/2-1;q+=3.5){
     for(const y of[3.1,8.1]){B(u+q,y,v+side*(d/2+.05),1.65,3.1,.13,glass);B(u+q,y-.2,v+side*(d/2+.18),2.1,.2,.45,trim);B(u+q,y+3.1,v+side*(d/2+.2),2.1,.18,.45,trim);B(u+q-.94,y,v+side*(d/2+.15),.17,3.2,.25,trim);B(u+q+.94,y,v+side*(d/2+.15),.17,3.2,.25,trim);}
     B(u+q,7.6,v+side*(d/2+.7),2.4,.15,1.5,trim);B(u+q,7.9,v+side*(d/2+1.35),2.4,.7,.1,metal);
    }
    for(const q of[-w/2+.4,w/2-.4])B(u+q,2.4,v+side*d/2,.7,10.3,.65,trim);
   }
   const [x,z]=P(u,v);hip(x,z,d+.9,w+.9,12.7,2.6);collision(x,z,d,w);
  }
  wing(-width*.33,0,width*.34,depth);wing(width*.33,0,width*.34,depth);wing(0,0,width*.32,depth+12);
  // Projecting corner pavilions, lantern roofs, quoins and paired square towers.
  for(const u of[-width*.47,-width*.18,width*.18,width*.47]){
   B(u,2.4,-depth/2+.3,5.1,10.5,4,wall);const [x,z]=P(u,-depth/2+.3);hip(x,z,5.8,5.8,13.2,2.4);cylinder(x,15.6,z,.23,1.5,metal,.02);
   for(let y=3;y<12;y+=1.3)B(u-2.5,y,-depth/2-1.8,.6,.35,.4,trim);
  }
  for(const u of[-width*.145,width*.145]){B(u,12.2,0,3.7,4.2,4.4,wall);B(u,16.4,0,4.4,.3,5,trim);B(u,13,-2.28,1.7,2.7,.16,glass);}
  const [dx,dz]=P(0,0);B(0,12.2,0,width*.28,4.2,depth*.72,wall);dome(dx,dz,large?10.2:8.3,16.4,6,4.0);
  // Central entrance arch and pediment are open, rather than a filled rectangle.
  B(0,2.4,-depth/2-4.2,13,.35,8,trim);
  for(const side of[-1,1])B(side*4.8,2.7,-depth/2-6,1.4,8.2,2,trim);
  B(0,10.9,-depth/2-6,12,.6,2.4,trim);B(0,11.5,-depth/2-6,13,.4,3,trim);
  const arch=[];for(let j=0;j<=20;j++){const a=j/20*Math.PI,q=P(Math.cos(a)*4.2,-depth/2-6);arch.push(new T.Vector3(q[0],8.2+Math.sin(a)*2.2,q[1]));}add(new T.TubeGeometry(new T.CatmullRomCurve3(arch),20,.3,6,false),trim);
  const q1=P(-6.5,-depth/2-6),q2=P(0,-depth/2-6),q3=P(6.5,-depth/2-6);line([q1[0],11.9,q1[1]],[q2[0],14,q2[1]],.22);line([q2[0],14,q2[1]],[q3[0],11.9,q3[1]],.22);
  for(let i=0;i<6;i++)B(0,.35+i*.34,-depth/2-9+i*.55,15,.34,5.5-i*.55,base);
  return width;
 }
 // The long axis is east/west: mansion west, Durbar Hall east, office south.
 box(0,-.16,0,344,.3,124,lawn);box(0,.15,0,332,.12,112,paving);box(0,.28,0,316,.08,96,lawn);
 for(const z of[-53,53])box(0,.3,z,330,.08,7,drive);for(const x of[-162,162])box(x,.3,0,7,.08,108,drive);
 palace(-108,-3);palace(108,-3,{large:true,facing:-1});
 // Mansion's pool and west/east crescent-shaped arrival forecourts.
 box(-73,.35,-3,12,.3,27,trim);box(-73,.67,-3,10,.03,25,water);
 for(const x of[-146,146]){disk(x,-3,12,20,paving,.42);disk(x,-3,8,14,water,.46);for(let i=0;i<5;i++)box(x+(x<0?-1:1)*(9+i*.6),.47+i*.18,-3,1,.18,30+i,base);}
 function annex(x,z,w,d,h=8.8){
  box(x,.4,z,w,1.1,d,base);box(x,1.5,z,w,h,d,wall);for(const y of[1.5,5.9,h+1.5])box(x,y,z,w+.6,.25,d+.6,trim);
  hip(x,z,w+1,d+1,h+1.8,2.3);collision(x,z,w,d);
  for(const side of[-1,1])for(let a=-w/2+2.5;a<w/2-1;a+=3.7)for(const y of(h<5?[2.0]:[2.3,6.7])){box(x+a,y,z+side*(d/2+.05),1.6,2.8,.12,glass);box(x+a,y+2.8,z+side*(d/2+.12),2,.16,.35,trim);}
  for(const side of[-1,1]){box(x+side*(w/2-3),1.5,z,5,h,d+3,wall);hip(x+side*(w/2-3),z,5.7,d+3.7,h+1.8,2.5);}
 }
 annex(-35,-43,34,12);annex(35,-43,34,12);annex(0,36,54,14);dome(0,36,4.2,12.6,3.2,1.1);
 // Grand central lawn, paired parterres, fountains and axial paths.
 box(0,.4,-7,116,.06,50,paving);box(0,.48,-7,24,.06,43,lawn);
 for(const side of[-1,1])for(const z of[-24,-7,10]){
  const x=side*39;box(x,.48,z,41,.08,13,lawn);
  for(const zz of[-1,1])box(x,.58,z+zz*6.2,41,.55,.7,hedge);for(const xx of[-1,1])box(x+xx*20,.58,z,.7,.55,13,hedge);
  if(z===-7){box(x,.62,z,24,.4,4,trim);box(x,1.03,z,22,.02,2.5,water);}else for(const q of[-12,0,12]){disk(x+q,z,3.3,3.3,hedge,.58);disk(x+q,z,2.7,2.7,lawn,.64);}
 }
 for(const z of[-25,11]){disk(0,z,4.5,4.5,trim,.6);disk(0,z,3.5,3.5,water,.66);cylinder(0,.7,z,.25,1.3,trim,.18);}
 disk(0,-44,10,8,paving,.45);disk(0,-44,3,3,water,.5);
 // Low staff/service buildings stay on the south edge shown in the plan.
 for(const x of[-132,-91,-50,42,83,124])annex(x,57,34,7,3.2);
 for(const x of[-166,166])for(const z of[-58,58]){box(x,.3,z,4,3.5,4,wall);hip(x,z,4.6,4.6,3.8,1.1);}
 for(const z of[-61.2,61.2])for(const x of[-91,91])box(x,.35,z,154,1.5,.45,base);
 for(const x of[-170.5,170.5])for(const z of[-35,35])box(x,.35,z,.45,1.5,51,base);
 // A small modelled tree canopy makes the isolated library match the campus too.
 for(let x=-151;x<=151;x+=18)for(const z of[-59,48]){if(Math.abs(x)<15)continue;cylinder(x,.4,z,.18,3.2,base,.13,6);const g=new T.SphereGeometry(2.2,8,5);g.scale(1,1.2,1);g.translate(x,4.5,z);add(g,hedge);}
 source.floor(ox,oz,344*sx,124*sz,.3);
 return {height:26.8,structures:15,radius:190,entrance:[site.world[0]+ox+166*sx,site.world[1]+oz-3*sz],design:'June 2025 mansion elevation and supplied campus plan: domed residence, Durbar Hall, office, paired guesthouses and formal gardens.',modelEvidence:'user-supplied-governor-elevation-and-site-plan'};
}
