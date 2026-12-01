// Site-specific construction studies. Dimensions/heights illustrate stage, not a survey.
export function buildCoreSite(site,a){
 const {B,segment,crane,hoist,removeAt,part,ground}=a;
 if(!['agc-e-01b','agc-f-01','agc-e-11','agc-e-12'].includes(site.id))return null;
 const [x,z]=site.world;let count=0;
 const bounds=site.bounds;const padWidth=site.id==='agc-f-01'?224:(bounds[2]-bounds[0])*.9,padDepth=site.id==='agc-f-01'?220:(bounds[3]-bounds[1])*.94;
 const pad={x,z,y:ground(x,z)||0,width:padWidth,depth:padDepth};B(pad,'gravel',0,.2,0,padWidth,.25,padDepth);removeAt(pad);
 function model(x,z,width,depth,height=0){return{x,z,width,depth,height,y:ground(x,z)||0,yaw:0}}
 function yard(m){
  removeAt(m);B(m,'gravel',0,.13,0,m.width+20,.22,m.depth+22);
  for(const side of[-1,1]){B(m,'soil',side*(m.width/2+5),.8,0,8,1.5,m.depth+8);B(m,'concrete',side*m.width/2,.9,0,.8,1.8,m.depth);B(m,'concrete',0,.9,side*m.depth/2,m.width,1.8,.8)}
  B(m,'concrete',0,.3,0,m.width,.3,m.depth);
  for(let xx=-m.width/2+3;xx<m.width/2;xx+=4)B(m,'rebar',xx,.49,0,.06,.07,m.depth-4);
  for(let zz=-m.depth/2+3;zz<m.depth/2;zz+=4)B(m,'rebar',0,.53,zz,m.width-4,.07,.06);
  // Sheet-pile joints and perimeter safety mesh.
  for(let xx=-m.width/2;xx<m.width/2;xx+=5)for(const side of[-1,1]){B(m,'steel',xx,1.2,side*m.depth/2,.12,2.4,.25);B(m,'fence',xx,2,side*(m.depth/2+3),4.6,1.3,.08)}
 }
 function cage(m,xx,zz,h=3){for(const dx of[-.6,.6])for(const dz of[-.6,.6])B(m,'rebar',xx+dx,h/2+.6,zz+dz,.08,h,.08);for(let yy=1;yy<h+.5;yy+=.5){B(m,'rebar',xx,yy,zz-.6,1.3,.07,.07);B(m,'rebar',xx,yy,zz+.6,1.3,.07,.07)}}
 function compound(m){
  // Service lane, site cabins and neatly stacked construction materials.
  const laneZ=m.depth/2+15;B(m,'gravel',0,.16,laneZ,m.width+32,.18,9);
  for(let i=0;i<3;i++){const xx=-m.width*.35+i*8;B(m,'cabin',xx,1.65,laneZ+9,6.5,3,3.5);B(m,'roof',xx,3.25,laneZ+9,7,.14,4);for(let j=0;j<2;j++)B(m,'glass',xx-1.7+j*2.6,1.8,laneZ+7.2,1.1,1,.05)}
  for(let i=0;i<5;i++){B(m,'timber',m.width*.23+i*3,.65,laneZ+8,2.2,1,5);B(m,'steel',m.width*.25+i*2,.45,-m.depth/2-8,.35,.65,9)}
  for(let side of[-1,1])for(let zz=-m.depth/2;zz<m.depth/2;zz+=8){B(m,'steel',side*(m.width/2+12),1.2,zz,.12,2.4,.12);B(m,'fence',side*(m.width/2+12),1.3,zz+3.8,.08,1.9,7.5)}
 }
 function core(m,xx,zz,w,d,h){
  for(const side of[-1,1]){B(m,'concrete',xx+side*w/2,h/2,zz,.7,h,d);B(m,'concrete',xx,h/2,zz+side*d/2,w,h,.7)}
  for(let yy=2;yy<h;yy+=3)for(const side of[-1,1]){B(m,'formwork',xx,yy,zz+side*(d/2+.5),w+1,1.3,.35);B(m,'net',xx,yy+1.3,zz+side*(d/2+.55),w+1,1.2,.15);B(m,'formwork',xx+side*(w/2+.5),yy,zz,.35,1.3,d+1);B(m,'net',xx+side*(w/2+.55),yy+1.3,zz,.15,1.2,d+1)}
  for(let i=0;i<8;i++){B(m,'rebar',xx-w/2+i*w/7,h+1,zz-d/2,.09,2,.09);B(m,'rebar',xx-w/2+i*w/7,h+1,zz+d/2,.09,2,.09)}
 }
 if(site.id==='agc-e-01b'){
  const m=model(x,z,158,142);yard(m);compound(m);count++;
  // Distinct broad legislature raft: separate chamber and committee wings.
  for(const [xx,zz,w,d]of[[-39,-15,54,63],[36,-15,48,63],[0,48,104,29]]){
   B(m,'concrete',xx,.7,zz,w,.6,d);for(const side of[-1,1]){B(m,'concrete',xx+side*w/2,2,zz,.65,3,d);B(m,'concrete',xx,2,zz+side*d/2,w,3,.65)}
   for(let q=-w/2+6;q<w/2;q+=10){cage(m,xx+q,zz-d/2+5,3);cage(m,xx+q,zz+d/2-5,3)}
  }
  // Central spire foundation cage; the future spire is not erected.
  for(let i=0;i<28;i++){const t=i*Math.PI*2/28,xx=Math.cos(t)*14,zz=Math.sin(t)*14-15;B(m,'rebar',xx,2.5,zz,.14,4,.14)}
  for(let yy=1;yy<4;yy+=.8)for(let i=0;i<28;i++){const t=i*Math.PI*2/28,tt=(i+1)*Math.PI*2/28;segment(m,'rebar',[14*Math.cos(t),yy,14*Math.sin(t)-15],[14*Math.cos(tt),yy,14*Math.sin(tt)-15],.1)}
  crane(x-63,z-47,m.y,32,49,.7,site.id);crane(x+65,z+37,m.y,27,43,2.8,site.id);hoist({...m,width:60,height:5},1,site.id);
 }else if(site.id==='agc-f-01'){
  const m=model(x,z,194,182);yard(m);compound(m);count++;
  // Judicial complex: wide, regular raft bays, low wall starts and column cages.
  for(let xx=-78;xx<=78;xx+=26)for(let zz=-70;zz<=70;zz+=28){B(m,'concrete',xx,.8,zz,4,.7,4);cage(m,xx,zz,2.8)}
  for(const xx of[-55,0,55]){B(m,'concrete',xx,1.7,0,1,2.7,138);for(const zz of[-67,0,67])B(m,'concrete',xx,1.7,zz,34,2.7,.8)}
  B(m,'concrete',0,.8,0,35,.8,44);crane(x-80,z-72,m.y,29,58,2,site.id);crane(x+80,z+65,m.y,26,52,4,site.id);hoist({...m,width:135,height:5},2,site.id);
 }else{
  const n=site.id==='agc-e-11'?2:3;
  for(let i=0;i<n;i++){
   const zz=z+(i-(n-1)/2)*(n===2?168:133),m=model(x,zz,70,91,20);yard(m);count++;const w=48,d=54,h=19.8;
   B(m,'concrete',0,1,0,58,1,66);
   // Open floor plates and a substantial central core with climbing formwork.
   for(let f=0;f<=6;f++){B(m,'concrete',0,1+f*3.3,0,w,.25,d);for(const xx of[-24,24])for(const zc of[-27,0,27])B(m,'steel',xx,2.6+f*3.3,zc,.48,3.3,.48)}
   core(m,0,0,19,23,24);
   for(const side of[-1,1]){
    for(const [u,v]of[[-24,0],[0,24]]){segment(m,'steel',[u,1,side*27],[v,20.8,side*27],.65);segment(m,'steel',[v,1,side*27],[u,20.8,side*27],.65)}
    segment(m,'steel',[side*24,1,-27],[side*24,20.8,0],.65);segment(m,'steel',[side*24,20.8,0],[side*24,1,27],.65);
    B(m,'net',0,19,side*28,49,2,.1);
   }
   for(let k=0;k<5;k++){B(m,'formwork',-20+k*10,21,29,9,.16,3);B(m,'steel',-20+k*10,22,30.4,.1,2,.1)}
   crane(x-29,zz-28,m.y,38,43,i*1.6+1,site.id);hoist({...m,width:48,height:22},i+2,site.id);
   if(i===0)compound(m);
  }
 }
 return {structures:count,kind:site.id==='agc-e-01b'?'legislature-foundations':site.id==='agc-f-01'?'judicial-raft':'diagrid-and-climbing-core'};
}
