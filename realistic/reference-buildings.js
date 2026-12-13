import * as T from 'three';

// Public drawing / presentation reconstructions. No external mesh assets.
export function buildReferenceBuilding(b,site,p,m,{mobile=false}={},{block,path,court,parking,entry,tree}){
 const id=site.id;
 if(!['financial-sbi','financial-bank-of-baroda','financial-indian-bank','bits-amaravati','doubletree'].includes(id))return null;
 // BoB has a published silhouette but no verified dimensional elevation. Keep
 // its proportions when fitting the narrow parcel, rather than stretching it tall.
 const vertical=id==='financial-bank-of-baroda'?Math.min(1,(site.modelFit?.width||40)/(site.modelLayout?.width||40)):1;
 if(vertical!==1){const original=b;b={...original,box(x,y,z,w,h,d,mat){original.box(x,y*vertical,z,w,h*vertical,d,mat);},beam(a,c,r,mat){original.beam([a[0],a[1]*vertical,a[2]],[c[0],c[1]*vertical,c[2]],r,mat);},add(g,mat){g.scale(1,vertical,1);original.add(g,mat);}};}
 const slate=new T.MeshStandardMaterial({color:0x46575c,roughness:.48}),stone=new T.MeshStandardMaterial({color:0xc5c2b5,roughness:.85}),bronze=new T.MeshStandardMaterial({color:0x8c7256,roughness:.58}),green=new T.MeshStandardMaterial({color:0x697b50,roughness:1});
 const rect=(x,z,w,d)=>{const s=new T.Shape();s.moveTo(x-w/2,-z-d/2);s.lineTo(x+w/2,-z-d/2);s.lineTo(x+w/2,-z+d/2);s.lineTo(x-w/2,-z+d/2);s.closePath();return s;};
 const slab=(shape,y,h,mat,segments=mobile?24:48,angle=0,cx=0)=>{const g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:segments});g.rotateX(-Math.PI/2);g.rotateY(angle);g.translate(cx,y,0);b.add(g,mat);};
 function rounded(x,z,w,d,r=4){const s=new T.Shape(),a=x-w/2,c=-z-d/2;s.moveTo(a+r,c);s.lineTo(a+w-r,c);s.quadraticCurveTo(a+w,c,a+w,c+r);s.lineTo(a+w,c+d-r);s.quadraticCurveTo(a+w,c+d,a+w-r,c+d);s.lineTo(a+r,c+d);s.quadraticCurveTo(a,c+d,a,c+d-r);s.lineTo(a,c+r);s.quadraticCurveTo(a,c,a+r,c);return s;}
 function outline(points,y,r,mat){for(let i=1;i<points.length;i++)b.beam([points[i-1][0],y,points[i-1][1]],[points[i][0],y,points[i][1]],r,mat);}
 let height=0,structures=0;
 if(id==='financial-sbi'){
  // Public SBI floor plans / DBR: paired wings, central core, tapered base,
  // diagonal lattice and continuous solar canopy (G+14 programme).
  slab(rounded(0,0,91,62,16),.3,7.6,bronze);slab(rounded(0,0,94,65,17),7.9,.35,stone);slab(rounded(0,0,89,59,14),8.3,.2,green);
  const H=59,baseY=8.5;
  for(const side of[-1,1]){
   const cx=side*22,angle=-side*.26,ca=Math.cos(angle),sa=Math.sin(angle),P=(x,y,z)=>[cx+x*ca+z*sa,y,-x*sa+z*ca],levels=[];
   for(let j=0;j<=14;j++){const y=baseY+j*H/14,t=j/14,spread=.78+.22*Math.sin(Math.min(1,t*3)*Math.PI/2),w=39*spread,d=44*spread;levels.push({y,w,d});slab(rounded(0,0,w,d,4),y,.18,stone,undefined,angle,cx);}
   for(let j=0;j<levels.length-1;j++){
    const a=levels[j],c=levels[j+1],shape=rounded(0,0,(a.w+c.w)/2,(a.d+c.d)/2,4);slab(shape,a.y+.18,c.y-a.y-.18,p.glass,undefined,angle,cx);
   }
   // Diagonal grids on the long elevations, following the expanding lower skin.
   for(const face of[-1,1])for(let row=0;row<7;row++)for(let k=0;k<4;k++){
    const a=levels[row*2],c=levels[row*2+2],u=-.5+k/4,v=u+.25;
    b.beam(P(a.w*u,a.y,face*(a.d/2+.25)),P(c.w*v,c.y,face*(c.d/2+.25)),.15,p.cream);
    b.beam(P(a.w*v,a.y,face*(a.d/2+.25)),P(c.w*u,c.y,face*(c.d/2+.25)),.15,p.cream);
    b.beam(P(face*(a.w/2+.25),a.y,a.d*u),P(face*(c.w/2+.25),c.y,c.d*v),.15,p.cream);
    b.beam(P(face*(a.w/2+.25),a.y,a.d*v),P(face*(c.w/2+.25),c.y,c.d*u),.15,p.cream);
   }
   for(const edge of[-1,1])for(const face of[-1,1]){const pts=levels.map(q=>P(edge*q.w/2,q.y,face*(q.d/2+.45)));for(let j=1;j<pts.length;j++)b.beam(pts[j-1],pts[j],.55,p.cream);}
   for(const face of[-1,1])for(let row=1;row<6;row+=2){const yy=baseY+row*H/7,xx=side*5,zz=face*22.5;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([P(xx-4,yy,zz),P(xx,yy+4,zz),P(xx+4,yy,zz),P(xx,yy-4,zz)].flat(),3));g.setIndex(face<0?[0,1,2,0,2,3]:[0,2,1,0,3,2]);g.computeVertexNormals();b.add(g,bronze);}
   b.collider(cx,0,49,54);
  }
  b.box(0,8.5,5,9,59,25,stone);slab(rounded(0,0,94,57,3),69,1,stone);slab(rounded(0,0,90,53,2),70.02,.15,slate);
  for(let x=-41;x<43;x+=2)b.box(x,70.2,0,.12,.05,49,p.bronze);
  for(const x of[-39,-4,4,39])b.box(x,67,0,.6,3,43,p.cream);
  slab(rounded(0,-34,62,19,8),6.2,.4,slate);for(const x of[-23,23])b.beam([x,0,-41],[x*.7,6.2,-34],.28,p.cream);
  path(0,-47,88,12);parking(0,45,82,12);for(const side of[-1,1])for(const z of[-39,31])tree(side*48,z);height=70.4;structures=3;
 }else if(id==='financial-bank-of-baroda'){
  // Published Amaravati render: copper vertical screen, glazed central seam,
  // triangular undercut over the transparent entrance podium.
  b.box(0,.2,0,32,.4,31,stone);b.box(0,.6,0,29,37.4,27,p.glass);
  for(const side of[-1,1]){
   const x0=side<0?-15:1,x1=side<0?-1:15;
   for(let x=x0;x<x1;x+=.85){const low=6+7*(1-Math.abs(x)/15);b.box(x,low,-14,.28,38-low,.65,bronze);b.box(x,6,14,.28,32,.65,bronze);}
   for(let z=-13;z<=13;z+=.85){const low=6+7*(1-Math.abs(z)/14);b.box(side*15,low,z,.65,38-low,.28,bronze);}
   const crest=new T.RingGeometry(2.7,3.05,32);crest.rotateY(side*Math.PI/2);crest.translate(side*15.42,28,0);b.add(crest,stone);
   b.beam([side*15,6,-14.5],[side*1.5,13,-14.5],.16,stone);
  }
  b.box(0,4,-14,2.6,34,.2,p.glass);b.box(0,38,0,31,.65,29,stone);b.box(0,39,0,12,2,8,slate);
  for(let y=4;y<37;y+=3.6){b.box(0,y,-14.08,2.4,.13,.2,stone);b.box(0,y,14.08,29,.13,.2,stone);}
  for(let z=-12;z<=12;z+=3.6)b.box(-15.35,1,z,.15,35,1.7,p.glass);
  entry(0,-17,14,7,4);path(0,-21,32,5);b.collider(0,0,31,29);height=41;structures=1;
 }else if(id==='financial-indian-bank'){
  // NBCC public tender elevations A-D, July 2026: 18.285 x 33.775 m grid,
  // six occupied levels, terrace +22.5, upper frame/mumty +25.5 m.
  const w=18.285,d=33.775;b.box(0,0,0,w+2,.6,d+2,stone);b.box(0,.6,0,w,21.9,d,p.glass);
  for(const side of[-1,1]){b.box(side*(w/2-1),.6,0,2,24.9,d,stone);for(let x=-6.5;x<=6.5;x+=1.15)b.box(x,8.1,-d/2-.28,.3,10.8,.65,bronze);for(let z=-14;z<=14;z+=1.15)b.box(side*(w/2+.1),8.1,z,.65,10.8,.3,bronze);}
  for(const y of[4.5,8.1,11.7,15.3,18.9,22.5])b.box(0,y,0,w+.3,.22,d+.3,stone);
  b.box(0,25.5,0,w+1,.6,d+1,stone);for(const x of[-6,0,6])for(const z of[-14,14])b.box(x,22.5,z,.45,3,.45,stone);
  for(const side of[-1,1]){b.box(0,19.15,side*(d/2-.4),w-3,.5,1,green);for(let x=-6;x<=6;x+=2.4)b.box(x,19.1,side*(d/2-.4),1.7,.7,.8,green);}
  entry(0,-20,10,6,3.8);path(0,-24,28,7);parking(0,23,28,8);b.collider(0,0,w,d);height=26.1;structures=1;
 }else if(id==='bits-amaravati'){
  // March 2026 review boards: three linked courtyard loops with planted roofs,
  // curved entrance bar, disc auditorium, towers behind and low-rise residences.
  function loop(cx,cz,rx,rz,angle){
   const s=new T.Shape();s.absellipse(0,0,rx,rz,0,Math.PI*2,false);const hole=new T.Path();hole.absellipse(0,0,rx*.61,rz*.56,0,Math.PI*2,true);s.holes.push(hole);
   const part=(y,h,mat)=>{const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:mobile?40:72});g.rotateX(-Math.PI/2);g.rotateY(angle);g.translate(cx,y,cz);b.add(g,mat);};
   part(.3,13.6,p.glass);for(const y of[.3,4.8,9.3,13.9])part(y,.22,p.cream);part(14.15,.35,green);
   for(let k=0;k<(mobile?28:48);k++){const a=k/(mobile?28:48)*Math.PI*2,x=rx*Math.cos(a),z=rz*Math.sin(a),ca=Math.cos(angle),sa=Math.sin(angle);b.beam([cx+x*ca+z*sa,.5,cz-x*sa+z*ca],[cx+x*ca+z*sa,14,cz-x*sa+z*ca],.23,p.cream);}
   // Segmented collisions leave the courtyard traversable.
   for(let k=0;k<16;k++){const a=(k+.5)/16*Math.PI*2,x=rx*.79*Math.cos(a),z=rz*.79*Math.sin(a),ca=Math.cos(angle),sa=Math.sin(angle);b.collider(cx+x*ca+z*sa,cz-x*sa+z*ca,rx*.28,rz*.3);}
  }
  for(const [x,z,a]of[[86,-90,.18],[86,0,-.18],[86,90,.18]])loop(x,z,58,37,a);
  for(const z of[-46,45]){b.box(88,.3,z,15,13.6,30,p.glass);b.box(88,13.9,z,15,.22,30,p.cream);b.box(88,14.15,z,15,.35,30,green);}
  const entrance=rounded(0,-147,266,35,14);for(const x of[-70,48]){const hole=new T.Path();hole.absellipse(x,147,18,7,0,Math.PI*2,true);entrance.holes.push(hole);}slab(entrance,.2,9.5,p.glass);slab(entrance,9.7,.5,p.cream);
  for(let x=-120;x<=120;x+=8)b.box(x,.3,-165,.35,9.4,.35,p.cream);
  const disc=new T.Shape();disc.absellipse(-47,3,40,31,0,Math.PI*2,false);slab(disc,4,5,p.glass);slab(disc,9,.4,p.cream);
  for(let i=0;i<7;i++){const x=-123+(i%3)*43,z=43+Math.floor(i/3)*49;block(x,z,26,26,8+(i%3),stone,{fins:true});}
  for(let ix=0;ix<3;ix++)for(let iz=0;iz<3;iz++){const x=-128+ix*37,z=-108+iz*32;block(x,z,25,22,3,p.cream);b.box(x,10.8,z,18,.15,15,green);}
  path(8,0,8,260);entry(0,-174,47,12,7);for(let z=-100;z<155;z+=27)tree(22,z);height=42;structures=21;
 }else if(id==='doubletree'){
  // Consultant's Amaravati G+25 / 110m programme and front facade photograph:
  // one tall hotel tower, punched guestroom grid, recessed roof crown, podium.
  slab(rounded(0,12,106,64,8),.3,9.8,stone);slab(rounded(0,12,109,67,9),10.1,.4,p.cream);
  slab(rounded(5,16,47,35,5),10.5,94.5,stone);
  for(let f=0;f<23;f++)for(const side of[-1,1]){
   const y=12+f*3.9;for(let x=-15;x<=25;x+=6.6){b.box(x,y,16+side*17.55,4.5,2.35,.12,p.glass);b.box(x,y+2.35,16+side*17.7,4.8,.14,.4,p.cream);}
   for(let z=5;z<30;z+=6)b.box(5+side*23.55,y,z,.12,2.35,4.2,p.glass);
  }
  for(const side of[-1,1])b.box(5+side*23,10.5,16,2.2,98,35,bronze);
  b.box(5,105,16,47,.45,35,p.cream);b.box(5,109.4,16,49,.6,37,p.cream);for(const x of[-16,5,26])for(const z of[1,31])b.box(x,105,z,.6,4.4,.6,stone);
  slab(rounded(-25,-7,36,21,5),10.6,.3,green);b.box(-25,10.95,-7,24,.3,9,p.glass);entry(0,-25,46,15,6);court(0,-43,112,18);parking(0,57,112,12);b.collider(5,16,47,35);b.collider(0,12,106,64);height=110;structures=2;
 }
 return {height:height*vertical,structures};
}
