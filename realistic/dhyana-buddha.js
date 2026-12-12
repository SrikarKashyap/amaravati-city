import * as T from 'three';

// Locally sculpted from Anandajoti Bhikkhu's front, side and face photographs.
// Local front is -Z; the site transform faces the monument east. Dimensions are metres; the complete monument is 38m.
export function buildDhyanaBuddha(b,m,{mobile=false}={}){
 const material=(color,roughness=.86)=>{const a=m.concrete.clone();a.map=null;a.color.setHex(color);a.roughness=roughness;return a;};
 const stone=material(0xc8ccbb),fold=material(0xb2b7a6),hair=material(0x777e75),ivory=material(0xd0c8b4),relief=material(0xaf8966),shadow=material(0x4c514b),paving=material(0x9a9788);
 const seg=mobile?16:28;
 function ell(x,y,z,rx,ry,rz,mat=stone){const g=new T.SphereGeometry(1,seg,mobile?10:18);g.scale(rx,ry,rz);g.translate(x,y,z);b.add(g,mat);}
 function curve(points,r,mat=stone,steps=24){const c=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));b.add(new T.TubeGeometry(c,steps,r,mobile?5:8,false),mat);}
 function limb(points,radii,flatten=1,mat=stone){
  const c=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),N=mobile?18:30,R=mobile?12:20,frame=c.computeFrenetFrames(N,false),v=[],ix=[];
  for(let i=0;i<=N;i++){const t=i/N*(radii.length-1),k=Math.min(radii.length-2,Math.floor(t)),r=T.MathUtils.lerp(radii[k],radii[k+1],t-k),p=c.getPoint(i/N);for(let j=0;j<=R;j++){const a=j/R*Math.PI*2,q=p.clone().addScaledVector(frame.normals[i],Math.cos(a)*r).addScaledVector(frame.binormals[i],Math.sin(a)*r*flatten);v.push(q.x,q.y,q.z);if(i<N&&j<R){const n=i*(R+1)+j;ix.push(n,n+1,n+R+1,n+1,n+R+2,n+R+1);}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();b.add(g,mat);
 }
 // Courtyard and circular museum, with moulded cornices and relief panels.
 b.box(0,-.3,0,80,.35,88,paving);b.floor(0,0,80,88,.05);
 b.cylinder(0,0,0,18.8,4.1,ivory,18.8,64);b.cylinder(0,4.1,0,19.3,.45,ivory,19.3,64);
 b.cylinder(0,4.55,0,18.6,2.15,ivory,18.6,64);
 for(const[y,r,h]of[[.15,19.2,.3],[3.5,19.05,.28],[6.7,19.05,.3],[7,19.4,.38],[7.4,19.1,.28],[8,18.6,.25]])b.cylinder(0,y,0,r,h,ivory,r,64);
 for(let i=0;i<48;i++){const a=i/48*Math.PI*2,x=Math.sin(a)*18.78,z=Math.cos(a)*18.78;if(z<-16&&Math.abs(x)<5)continue;const g=new T.BoxGeometry(2.05,1.25,.12);g.rotateY(a);g.translate(x,5.6,z);b.add(g,relief);for(let j=0;j<3;j++){const aa=a+(j-1)*.028;ell(Math.sin(aa)*18.9,5.7,Math.cos(aa)*18.9,.16,.38,.14,ivory);}}
 // Front door and pavilion porch; twin flights rise to the museum terrace.
 b.box(0,.1,-18.83,4,3.3,.15,shadow);b.box(0,4.56,-18.7,3.4,2,.18,shadow);
 for(const s of[-1,1]){
  for(let i=0;i<19;i++)b.box(s*10,i*.235,-29+i*.55,6.4,.235,11-i*.55,ivory);
  for(const x of[s*6.5,s*13.5]){b.beam([x,.4,-34],[x,4.9,-23],.085,m.silver);for(let j=0;j<6;j++)b.box(x,j*.8,-33+j*1.85,.07,1.05,.07,m.silver);}
  b.cylinder(s*24,4.5,0,5.6,.45,ivory,5.6,32);
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;b.cylinder(s*24+Math.sin(a)*4.4,4.9,Math.cos(a)*4.4,.35,4.5,ivory,.3,10);}
  const dome=new T.SphereGeometry(5.5,24,12,0,Math.PI*2,0,Math.PI/2);dome.scale(1,.65,1);dome.translate(s*24,9.4,0);b.add(dome,ivory);b.cylinder(s*24,12.9,0,.4,1.3,ivory,.12,12);
 }
 for(const x of[-3.5,3.5]){b.box(x,4.5,-20.5,.65,3.3,.65,ivory);b.box(x,.1,-20.5,.8,3.9,.8,ivory);}
 const arch=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI;arch.push([Math.cos(a)*4.4,7.1+Math.sin(a)*2.8,-19.7]);}curve(arch,.32,ivory);
 for(const x of[-28,28])for(const z of[-28,28]){b.box(x,.065,z,17,.06,20,m.grass);b.box(x,.13,z+11,5,.45,.7,m.wood);}
 // Double lotus frieze around the seat.
 for(let layer=0;layer<2;layer++)for(let i=0;i<(mobile?40:64);i++){const a=(i+.5*layer)/(mobile?40:64)*Math.PI*2,r=18.25-layer*.25;const g=new T.SphereGeometry(1,8,8);g.scale(.67,.7,.32);g.rotateY(a);g.translate(Math.sin(a)*r,7.9+layer*.5,Math.cos(a)*r);b.add(g,layer?stone:ivory);}
 // Crossed thighs and shins are curved, tapered volumes rather than boxes.
 limb([[-12.4,11,-.8],[-10.5,11.3,-4],[-4,10.9,-5.9],[3.8,10.7,-4.8],[8.3,11.2,-1.5]],[2.9,2.7,2.3,1.75,1.2],1.05);
 limb([[12.4,11,-.8],[10.5,11.5,-4.1],[5,11.5,-6],[0,12.3,-4.2],[-6.7,12.3,-1.5]],[2.9,2.7,2.1,1.5,1.1],1.05);
 ell(-12.2,11.5,-.7,3.2,3.1,3.5);ell(12.2,11.5,-.7,3.2,3.1,3.5);
 // Continuous elliptical trunk, narrowing at waist, with broad human shoulders.
 const profiles=[[11,4.9,2.9],[13,5.2,3],[17,5.6,2.9],[21,6.4,3.05],[24,7,3],[25.2,6.6,2.8],[25.9,4.6,2.4],[26.2,2.8,2.2]];
 const verts=[],ind=[],N=mobile?32:56;
 for(let j=0;j<profiles.length;j++){const[y,rx,rz]=profiles[j];for(let i=0;i<=N;i++){const a=i/N*Math.PI*2;verts.push(rx*Math.sin(a),y,rz*Math.cos(a));if(j<profiles.length-1&&i<N){const q=j*(N+1)+i;ind.push(q,q+N+1,q+1,q+1,q+N+1,q+N+2);}}}
 const torso=new T.BufferGeometry();torso.setAttribute('position',new T.Float32BufferAttribute(verts,3));torso.setIndex(ind);torso.computeVertexNormals();b.add(torso,stone);
 b.cylinder(0,25.5,0,2.35,3.4,stone,2.15,32);
 // Arms rest beside the torso, then turn inward to the two meditating hands.
 for(const s of[-1,1]){
  ell(s*6.55,24,0,2,2,2.25);
  limb([[s*6.8,24,0],[s*7.2,20,-.3],[s*7.7,15,-.8],[s*7.2,13.8,-2.6],[s*4.5,13.4,-4.1],[s*1.3,13.2,-4.7]],[1.9,1.7,1.55,1.4,1.13,.7],1);
  ell(s*1.2,13.25+(s>0?.32:0),-4.8,2,.5,1.05);
  for(let j=0;j<4;j++)curve([[s*2.2,13.4+(s>0?.32:0),-5.1+j*.25],[s*.5,13.45+(s>0?.32:0),-5.22+j*.25],[s*.15,13.3+(s>0?.32:0),-5+j*.25]],.14,stone,8);
  ell(s*.38,13.9,-4.5,.6,.25,.35);
 }
 // Head and face; raised eyelids, eyebrows, nose, lips and long ear lobes.
 ell(0,31.15,0,3.05,4.25,2.55);ell(0,28.35,-.5,2.1,.95,1.9);
 for(const s of[-1,1]){
  ell(s*3,30.5,0,.55,1.65,.65);ell(s*3.05,29.15,0,.42,.9,.43);ell(s*3.22,30.7,-.42,.22,.9,.19,fold);
  curve([[s*.45,32.9,-2.35],[s*1.2,33.12,-2.35],[s*1.95,32.92,-1.95]],.14,hair,16);
  curve([[s*.48,32.12,-2.56],[s*1.14,32.3,-2.55],[s*1.9,32.07,-2.13]],.12,stone,16);
  curve([[s*.5,32.02,-2.57],[s*1.13,31.95,-2.58],[s*1.87,32.01,-2.16]],.055,shadow,16);
  ell(s*1.65,30.6,-1.85,1,.85,.6);ell(s*.48,30.7,-2.64,.45,.28,.38);
 }
 limb([[0,32.55,-2.35],[0,31.65,-2.75],[0,30.8,-3.12]],[.29,.36,.48],.95);
 curve([[-1,29.98,-2.3],[-.45,30.12,-2.65],[0,30.02,-2.76],[.45,30.12,-2.65],[1,29.98,-2.3]],.16,stone);
 curve([[-.95,29.92,-2.35],[0,29.84,-2.77],[.95,29.92,-2.35]],.045,shadow);
 curve([[-.85,29.78,-2.35],[0,29.63,-2.71],[.85,29.78,-2.35]],.17,stone);
 // Snail-shell curls and ushnisha preserve the recognisable crown silhouette.
 const crown=[[3.02,33.1],[3.05,33.6],[2.88,34.4],[2.48,35.3],[1.95,36.2],[1.28,37.1],[.55,37.75],[.05,38]];
 const cap=new T.LatheGeometry(crown.map(([r,y])=>new T.Vector2(r,y)),mobile?24:40);cap.scale(1,1,.83);cap.translate(0,0,.15);b.add(cap,hair);
 for(let row=0;row<11;row++){const y=33.35+row*.405;let k=0;while(k<crown.length-2&&crown[k+1][1]<y)k++;const a=crown[k],c=crown[k+1],rx=T.MathUtils.lerp(a[0],c[0],(y-a[1])/(c[1]-a[1])),n=Math.max(6,Math.round(rx*(mobile?5:9)));for(let i=0;i<n;i++){const t=(i+row%2*.5)/n*Math.PI*2;ell(rx*Math.sin(t),y,.15+rx*Math.cos(t)*.83,.2,.2,.2,hair);}}
 // Diagonal robe borders sweep around the left shoulder and across the chest.
 for(let i=0;i<8;i++){
  const low=13.3+i*1.45,hi=Math.min(26.15,low+7.5),pts=[];
  for(let j=0;j<=24;j++){const t=j/24,x=-5.25+t*11.1,y=low+(hi-low)*Math.pow(t,1.7),rx=5.4+(y-14)*.12,z=-Math.sqrt(Math.max(.08,1-(x/rx)**2))*3.07-.045;pts.push([x,y,z]);}curve(pts,.075,fold);
 }
 for(const s of[-1,1])for(let i=0;i<9;i++){const x=s*(2.6+i*1.35);curve([[x,13.2,-3.1],[x+s*.55,11.8,-6.3],[x+s*.3,9.1,-5.7]],.065,fold,16);}
 b.collider(0,0,39,39);b.floor(0,0,40,40,4.5);
 return {height:38,structures:1,projectTrees:[],entrance:[b.group.position.x,b.group.position.z-38],radius:82};
}
