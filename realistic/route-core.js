// Road distances follow the cached GIS topology. Coordinates never define new links.
export const toWorld=([lon,lat])=>[(lon-80.607)*111320*Math.cos(16.511*Math.PI/180),-(lat-16.511)*110540];
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function roadDirections(points){
 const cumulative=[0];for(let i=1;i<points.length;i++)cumulative.push(cumulative.at(-1)+distance(points[i-1],points[i]));
 const keep=new Set([0,points.length-1]),stack=[[0,points.length-1]];
 while(stack.length){const[a,b]=stack.pop();let far=12,index=-1;const dx=points[b][0]-points[a][0],dz=points[b][1]-points[a][1],length=dx*dx+dz*dz;for(let i=a+1;i<b;i++){const t=length?Math.max(0,Math.min(1,((points[i][0]-points[a][0])*dx+(points[i][1]-points[a][1])*dz)/length)):0,d=Math.hypot(points[i][0]-points[a][0]-t*dx,points[i][1]-points[a][1]-t*dz);if(d>far){far=d;index=i;}}if(index>=0){keep.add(index);stack.push([a,index],[index,b]);}}
 const indices=[...keep].sort((a,b)=>a-b),bearing=(a,b)=>(Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI+360)%360;
 const steps=[];if(indices.length>1)steps.push({kind:'head',atM:0,bearing:bearing(points[indices[0]],points[indices[1]])});
 for(let j=1;j<indices.length-1;j++){const a=indices[j-1],b=indices[j],c=indices[j+1],before=bearing(points[a],points[b]),after=bearing(points[b],points[c]),angle=((after-before+540)%360)-180;if(Math.abs(angle)>35)steps.push({kind:Math.abs(angle)>145?'uturn':angle>0?'right':'left',atM:cumulative[b],bearing:after});}
 return{steps,totalM:cumulative.at(-1)};
}
export function projectLine(point,line){
 let best=null,total=0;const lengths=[];for(let i=1;i<line.length;i++){const length=distance(line[i-1],line[i]);lengths.push(length);total+=length;}
 let travelled=0;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],length=lengths[i-1],t=length?Math.max(0,Math.min(1,((point[0]-a[0])*(b[0]-a[0])+(point[1]-a[1])*(b[1]-a[1]))/(length*length))):0,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],d=distance(point,p);if(!best||d<best.distance)best={point:p,distance:d,segment:i,t,fraction:total?(travelled+length*t)/total:0};travelled+=length;}
 return best;
}
export function makeRouter(data,{roads=null}={}){
 const roadConstraint=roads?makeRoadConstraint(roads):null;
 const {nodes,edges,components}=data,adj=nodes.map(()=>[]),grid=new Map(),cell=250;
 edges.forEach((e,index)=>{const[a,b,w,line]=e;adj[a].push({to:b,w,index,reverse:false});adj[b].push({to:a,w,index,reverse:true});const xs=line.map(p=>p[0]),zs=line.map(p=>p[1]);for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++){const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(index);}});
 function snaps(endpoint){
  const p=endpoint.point,max=endpoint.rings?180:600,candidates=new Set(),cx=Math.floor(p[0]/cell),cz=Math.floor(p[1]/cell),radius=Math.ceil(max/cell);
  for(let x=cx-radius;x<=cx+radius;x++)for(let z=cz-radius;z<=cz+radius;z++)for(const i of grid.get(x+','+z)||[])candidates.add(i);
  let found=[];for(const index of candidates){const hit=projectLine(p,edges[index][3]);if(!hit)continue;let access=hit.distance,anchor=p;if(endpoint.rings){for(const ring of endpoint.rings){const boundary=projectLine(hit.point,ring);if(boundary&&boundary.distance<access){access=boundary.distance;anchor=boundary.point;}}}if(access<=max)found.push({...hit,access,anchor,index,component:components[edges[index][0]]});}
  found.sort((a,b)=>a.access-b.access);if(!found.length)return[];return found.filter(h=>h.access<=found[0].access+(endpoint.rings?18:60)).slice(0,12);
 }
 function route(start,end){
  const ss=snaps(start),es=snaps(end);if(!ss.length||!es.length)throw Error('No mapped road access was found close enough to '+(!ss.length?start.name:end.name)+'.');
  let pairs=[];for(const a of ss)for(const b of es)if(a.component===b.component)pairs.push([a,b]);pairs.sort((a,b)=>a[0].access+a[1].access-b[0].access-b[1].access);
  if(!pairs.length)throw Error('These locations are on disconnected sections of the GIS road network. Choose another destination.');
  const [s,e]=pairs[0],sv=nodes.length,ev=sv+1,extra=new Map([[sv,[]],[ev,[]]]);
  const link=(a,b,w,line)=>{if(!extra.has(a))extra.set(a,[]);if(!extra.has(b))extra.set(b,[]);extra.get(a).push({to:b,w,line});extra.get(b).push({to:a,w,line:[...line].reverse()});};
  function split(hit,virtual){const[a,b,w,line]=edges[hit.index],before=[...line.slice(0,hit.segment),hit.point],after=[hit.point,...line.slice(hit.segment)];link(virtual,a,w*hit.fraction,[...before].reverse());link(virtual,b,w*(1-hit.fraction),after);}
  split(s,sv);split(e,ev);
  if(s.index===e.index){const line=edges[s.index][3],low=s.fraction<=e.fraction?s:e,high=low===s?e:s,coords=[low.point,...line.slice(low.segment,high.segment),high.point];link(sv,ev,edges[s.index][2]*Math.abs(e.fraction-s.fraction),low===s?coords:coords.reverse());}
  const costs=new Float64Array(nodes.length+2);costs.fill(Infinity);costs[sv]=0;const prev=new Map(),heap=[];
  function push(item){heap.push(item);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=item[0])break;heap[i]=heap[p];i=p;}heap[i]=item;}
  function pop(){const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=last[0])break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;}
  push([0,sv]);while(heap.length){const[cost,node]=pop();if(cost!==costs[node])continue;if(node===ev)break;for(const edge of [...(adj[node]||[]),...(extra.get(node)||[])]){const next=cost+edge.w;if(next<costs[edge.to]){costs[edge.to]=next;prev.set(edge.to,{from:node,edge});push([next,edge.to]);}}}
  if(!Number.isFinite(costs[ev]))throw Error('A connected road route could not be found.');
  const segments=[],edgeIds=[];let at=ev;while(at!==sv){const record=prev.get(at),edge=record.edge;let line=edge.line;if(!line){line=edges[edge.index][3];if(edge.reverse)line=[...line].reverse();edgeIds.push(edge.index);}segments.push(line);at=record.from;}
  let points=[];for(const line of segments.reverse())for(const p of line)if(!points.length||distance(points.at(-1),p)>.01)points.push(p);
  if(roadConstraint)points=normaliseRoadLine(points,roadConstraint,6);
  const routeDistance=roadConstraint?points.slice(1).reduce((sum,p,i)=>sum+geographicMetres(points[i],p),0):costs[ev];
  return {points,distanceM:routeDistance,startAccess:s.access,endAccess:e.access,startRoad:s.point,endRoad:e.point,startAnchor:s.anchor,endAnchor:e.anchor,edgeIds,startName:start.name,endName:end.name,resolutionM:data.resolutionM};
 }
 return{route,snaps,data};
}
export function makeJourney(points){
 const cumulative=[0];for(let i=1;i<points.length;i++)cumulative.push(cumulative.at(-1)+distance(points[i-1],points[i]));const total=cumulative.at(-1);
 return{total,sample(metres){const m=Math.max(0,Math.min(total,metres));let lo=1,hi=cumulative.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(cumulative[mid]<m)lo=mid+1;else hi=mid;}const i=lo,a=points[i-1]||points[0],b=points[i]||a,l=cumulative[i]-cumulative[i-1],t=l?(m-cumulative[i-1])/l:0;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}};
}

// Simplification may remove raster noise only when the full chord stays in GIS roads.
export function normaliseRoadLine(points,allowed,tolerance=6){
 if(points.length<3)return points;const keep=new Set([0,points.length-1]),stack=[[0,points.length-1]];
 while(stack.length){const [a,b]=stack.pop();if(b-a<2)continue;const p=points[a],q=points[b],dx=q[0]-p[0],dz=q[1]-p[1],len=dx*dx+dz*dz;let far=-1,index=a+1;
  for(let i=a+1;i<b;i++){const t=len?Math.max(0,Math.min(1,((points[i][0]-p[0])*dx+(points[i][1]-p[1])*dz)/len)):0,d=Math.hypot(points[i][0]-p[0]-t*dx,points[i][1]-p[1]-t*dz);if(d>far){far=d;index=i;}}
  if(far<=tolerance&&allowed(p,q))continue;if(far<.01)index=(a+b)>>1;keep.add(index);stack.push([a,index],[index,b]);
 }return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
}
export function makeRoadConstraint(roads){
 const bins=new Map(),cell=500,features=[];
 for(const f of roads)for(const rings of f.polygons){const coords=rings.flat(),b=[Infinity,Infinity,-Infinity,-Infinity];for(const p of coords){b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1]);}const feature={rings,b};features.push(feature);for(let x=Math.floor(b[0]/cell);x<=Math.floor(b[2]/cell);x++)for(let z=Math.floor(b[1]/cell);z<=Math.floor(b[3]/cell);z++){const key=x+','+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(feature);}}
 function inside(p,list){for(const {rings,b}of list){if(p[0]<b[0]-.001||p[0]>b[2]+.001||p[1]<b[1]-.001||p[1]>b[3]+.001)continue;let hit=false;for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],c=ring[j],dx=c[0]-a[0],dz=c[1]-a[1],len=dx*dx+dz*dz,t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len)):0;if(Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)<.001)return true;if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])hit=!hit;}if(hit)return true;}return false;}
 return(a,b)=>{const xmin=Math.min(a[0],b[0]),xmax=Math.max(a[0],b[0]),zmin=Math.min(a[1],b[1]),zmax=Math.max(a[1],b[1]),found=new Set();for(let x=Math.floor(xmin/cell);x<=Math.floor(xmax/cell);x++)for(let z=Math.floor(zmin/cell);z<=Math.floor(zmax/cell);z++)for(const f of bins.get(x+','+z)||[])if(f.b[2]>=xmin&&f.b[0]<=xmax&&f.b[3]>=zmin&&f.b[1]<=zmax)found.add(f);const list=[...found];if(!inside(a,list)||!inside(b,list))return false;const dx=b[0]-a[0],dz=b[1]-a[1],cuts=[0,1];for(const f of list)for(const ring of f.rings)for(let i=1;i<ring.length;i++){const c=ring[i-1],d=ring[i],ex=d[0]-c[0],ez=d[1]-c[1],det=dx*ez-dz*ex;if(Math.abs(det)<1e-10)continue;const cx=c[0]-a[0],cz=c[1]-a[1],t=(cx*ez-cz*ex)/det,u=(cx*dz-cz*dx)/det;if(t>0&&t<1&&u>=0&&u<=1)cuts.push(t);}cuts.sort((a,b)=>a-b);for(let i=1;i<cuts.length;i++){if(cuts[i]-cuts[i-1]<1e-9)continue;const t=(cuts[i]+cuts[i-1])/2;if(!inside([a[0]+dx*t,a[1]+dz*t],list))return false;}return true;};
}
function geographicMetres(a,b){const lat=(16.511-(a[1]+b[1])*.5/110540)*Math.PI/180,s=Math.sin(lat),e2=.00669437999014,w=Math.sqrt(1-e2*s*s),n=6378137/w,m=6378137*(1-e2)/(w*w*w),dx=(b[0]-a[0])/(111320*Math.cos(16.511*Math.PI/180))*Math.PI/180*n*Math.cos(lat),dy=(b[1]-a[1])/110540*Math.PI/180*m;return Math.hypot(dx,dy);}
