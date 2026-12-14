import * as T from 'three';

// Distinct structural models adapted from real skyscraper precedents, scaled to local blocks.
// All heights carry a constant + instance-height coefficient, so the same complete model works on phones.
export function referenceTowerParts(style,block){
 const parts=[],H=160;
 const geometry=(vertices,anchors,indices,finish=0)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('urbanAnchor',new T.Float32BufferAttribute(anchors,2));g.setAttribute('urbanFinish',new T.Float32BufferAttribute(new Float32Array(vertices.length/3).fill(finish),1));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2));g.setIndex(indices);g.computeVertexNormals();parts.push(g);return g;};
 const shaft=(outline,bottom,roof,finish=0,topScale=1)=>{const vertices=[],anchors=[],indices=[],n=outline.length;for(let level=0;level<2;level++)for(const[x,z]of outline){const a=level?roof(x,z):bottom,scale=level?topScale:1;vertices.push(x*scale,a[0]+H*a[1],z*scale);anchors.push(...a);}for(let i=1;i<n-1;i++)indices.push(0,i+1,i,n,n+i,n+i+1);for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,j,n+j,i,n+j,n+i);}for(let k=0;k<indices.length;k+=3)[indices[k+1],indices[k+2]]=[indices[k+2],indices[k+1]];const g=geometry(vertices,anchors,indices,finish);const flat=g.toNonIndexed();flat.computeVertexNormals();parts[parts.length-1]=flat;g.dispose();};
 const ribbon=(a,b,width=.12,finish=1)=>{const vertices=[],anchors=[];for(const point of[a,b]){const[x,c,t,z]=point;for(const sign of[-1,1]){vertices.push(x+sign*width,c+H*t,z);anchors.push(c,t);}}geometry(vertices,anchors,[0,2,1,1,2,3],finish);};
 const rect=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
 if(style===6){
  // 30 St Mary Axe: curved swelling envelope and tapered crown; the urban material supplies the filtered crossing diagrid.
  const N=32,M=24,vertices=[],anchors=[],indices=[];
  const radius=t=>.68+.39*Math.sin(Math.PI*t)-.65*Math.pow(t,5),point=(t,a)=>{const r=radius(t);return [Math.cos(a)*12*r,14*(1-t),t,Math.sin(a)*14*r];};
  for(let j=0;j<=M;j++)for(let i=0;i<N;i++){const p=point(j/M,i/N*Math.PI*2);vertices.push(p[0],p[1]+H*p[2],p[3]);anchors.push(p[1],p[2]);}
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N,c=(j+1)*N+i,d=(j+1)*N+(i+1)%N;indices.push(a,c,b,b,c,d);}geometry(vertices,anchors,indices);
 }else if(style===7){
  // Bank of China Tower: interlocking triangular shafts, unequal pointed crowns and structural diagonals.
  const triangles=[[[0,0],[-12,-13],[12,-13]],[[0,0],[12,-13],[12,13]],[[0,0],[12,13],[-12,13]],[[0,0],[-12,13],[-12,-13]]];
  const heights=[1,.87,.73,.93];triangles.forEach((p,i)=>shaft(p,[14,0],(x,z)=>[-22*(x/24+.5),heights[i]]));
  block(-9,-9,.45,.45,[-3,1],[7,1],1);block(9,-9,.45,.45,[-3,1],[5,1],1);
 }else if(style===8){
  // Shanghai World Financial Center: tapered body and an open trapezoidal crown, with altered proportions.
  shaft(rect(26,28),[14,0],()=>[0,.80],0,.70);
  shaft([[-9,-10],[-5,-10],[-5,10],[-9,10]],[0,.8],()=>[0,1],1,.85);
  shaft([[5,-10],[9,-10],[9,10],[5,10]],[0,.8],()=>[0,1],1,.85);
  block(0,0,16.5,20,[-3.2,1],[0,1],1);
 }else if(style===9){
  // Commerzbank: triangular plan, open central court and elevated garden platforms.
  const outer=[[0,-15],[13,8],[-13,8]],inner=[[0,-6],[5.2,3],[-5.2,3]];
  for(let i=0;i<3;i++){const j=(i+1)%3;shaft([outer[i],outer[j],inner[j],inner[i]],[14,0],()=>[-i*3,1]);}
  for(const t of[.28,.52,.76]){block(0,0,10,10,[0,t],[1,t],2);block(0,-11,4,7,[0,t],[1,t],2);}
  block(0,0,.45,.45,[-4,1],[8,1],1);
 }else if(style===10){
  // Stone-clad setback high-rise, providing a broad masonry counterpoint to the curved and faceted towers.
  shaft([[-12,-14],[7,-14],[12,-9],[12,14],[-12,14]],[14,0],(x)=>[-10*(x/24+.5),1]);
  for(const x of[-10,-4,2,8])block(x,0,.45,28,[14,0],[-10,1],1);
 }else if(style===13){
  // Chamfered pale-grid office tower: a quiet, broad companion to the signature forms.
  shaft([[-10,-14],[10,-14],[13,-11],[13,11],[10,14],[-10,14],[-13,11],[-13,-11]],[14,0],()=>[0,1]);
  for(const x of[-9,0,9])block(x,0,.35,27,[14,0],[0,1],1);
 }else if(style===14){
  // Urban perimeter block with a real courtyard and a single higher corner.
  block(-11,0,8,34,[14,0],[0,.76]);block(11,0,8,34,[14,0],[0,1]);block(0,-13,14,8,[14,0],[0,.76]);block(0,13,14,8,[14,0],[0,.6]);
  block(11,0,8,34,[-.7,1],[0,1],2);
 }else if(style===15){
  // Slab-and-podium modernism: long horizontal volumes, recessed upper floors and stone end walls.
  block(0,0,27,24,[14,0],[0,.8]);block(0,-3,23,18,[0,.8],[0,1]);block(-13,0,.65,24,[14,0],[0,.8],1);block(13,0,.65,24,[14,0],[0,.8],1);
 }else if(style===16){
  // Paired offset office wings above a common street block.
  block(-7,-3,11,26,[14,0],[0,1]);block(7,5,11,22,[14,0],[0,.72]);block(-7,-3,12,27,[-1,1],[0,1],1);
 }
 if(style===13){block(-2,-2,5,6,[0,1],[2.1,1],3);block(6,4,2.6,3.2,[0,1],[1.15,1],3);block(-6,6,5,3,[0,1],[.25,1],4);}
 if(style===15){block(-2,-5,5,6,[0,1],[2.1,1],3);block(6,1,2.6,3.2,[0,1],[1.15,1],3);block(-6,3,5,3,[0,1],[.25,1],4);}
 if(style===16){block(-7,-5,5,6,[0,1],[2.1,1],3);block(7,5,2.6,3.2,[0,.72],[1.15,.72],3);block(-7,5,5,3,[0,1],[.25,1],4);}

 return parts;
}
