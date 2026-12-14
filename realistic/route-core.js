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
 const roadConstraint=roads?makeRoadConstraint(roads,.95):null;
 const {nodes,edges,components}=data,adj=nodes.map(()=>[]),grid=new Map(),cell=250;
 edges.forEach((e,index)=>{const[a,b,w,line]=e;adj[a].push({to:b,w,index,reverse:false});adj[b].push({to:a,w,index,reverse:true});const xs=line.map(p=>p[0]),zs=line.map(p=>p[1]);for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++){const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(index);}});
 function snaps(endpoint){
  const p=endpoint.point,max=endpoint.rings?180:600,candidates=new Set(),cx=Math.floor(p[0]/cell),cz=Math.floor(p[1]/cell),radius=Math.ceil(max/cell);
  for(let x=cx-radius;x<=cx+radius;x++)for(let z=cz-radius;z<=cz+radius;z++)for(const i of grid.get(x+','+z)||[])candidates.add(i);
  let found=[];for(const index of candidates){const hit=projectLine(p,edges[index][3]);if(!hit)continue;let access=hit.distance,anchor=p;if(endpoint.rings){for(const ring of endpoint.rings){const boundary=projectLine(hit.point,ring);if(boundary&&boundary.distance<access){access=boundary.distance;anchor=boundary.point;}}}if(access<=max)found.push({...hit,access,anchor,index,component:components[edges[index][0]]});}
  found.sort((a,b)=>a.access-b.access);if(!found.length)return[];
  const nearby=found.filter(h=>h.access<=found[0].access+(endpoint.rings?18:60)).slice(0,12),represented=new Set(nearby.map(h=>h.component));
  // A nearby isolated extraction island must not hide a reachable public road.
  for(const hit of found)if(!represented.has(hit.component)){nearby.push(hit);represented.add(hit.component);if(represented.size>=12)break;}return nearby;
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
  if(roadConstraint)points=roadConstraint(points[0],points.at(-1))?[points[0],points.at(-1)]:roundRoadCorners(normaliseRoadLine(points,roadConstraint,12),roadConstraint);
  const routeDistance=roadConstraint?points.slice(1).reduce((sum,p,i)=>sum+geographicMetres(points[i],p),0):costs[ev];
  return {points,distanceM:routeDistance,startAccess:s.access,endAccess:e.access,startRoad:s.point,endRoad:e.point,startAnchor:s.anchor,endAnchor:e.anchor,edgeIds,startName:start.name,endName:end.name,resolutionM:data.resolutionM};
 }
 return{route,snaps,data,canDrive:roadConstraint};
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
 }const result=[...keep].sort((a,b)=>a-b).map(i=>points[i]);
 // Remove local extraction elbows left at the boundaries of RDP partitions.
 for(let i=1;i<result.length-1;){const a=result[i-1],p=result[i],b=result[i+1],dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz,t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len)):0,offset=Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);if(offset<=tolerance&&allowed(a,b)){result.splice(i,1);i=Math.max(1,i-1);}else i++;}
 // A junction spur can run a short distance down a street and immediately
 // retrace it. Remove only a collinear reversal with a clear pavement chord.
 for(let i=1;i<result.length-1;){
  const a=result[i-1],p=result[i],b=result[i+1],ap=distance(a,p),pb=distance(p,b);
  const dot=(p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1]);
  if(dot<-.99999*ap*pb&&Math.min(ap,pb)<30&&allowed(a,b)){
   result.splice(i,1);i=Math.max(1,i-1);
  }else i++;
 }
 return result;
}
// Small tangent arcs make car journeys turn naturally, only inside the carriageway.
export function roundRoadCorners(points,allowed){
 if(points.length<3)return points;const out=[points[0]];
 for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],la=distance(a,b),lb=distance(b,c),trim=Math.min(7,la*.3,lb*.3);if(trim<.3){out.push(b);continue;}const ux=(b[0]-a[0])/la,uz=(b[1]-a[1])/la,vx=(c[0]-b[0])/lb,vz=(c[1]-b[1])/lb,dot=ux*vx+uz*vz;if(dot>.995||dot<-.7){out.push(b);continue;}const p=[b[0]-ux*trim,b[1]-uz*trim],q=[b[0]+vx*trim,b[1]+vz*trim],arc=[];for(let k=0;k<=8;k++){const t=k/8,u=1-t;arc.push([u*u*p[0]+2*u*t*b[0]+t*t*q[0],u*u*p[1]+2*u*t*b[1]+t*t*q[1]]);}const candidate=[out.at(-1),...arc,c];if(candidate.slice(1).every((p,j)=>allowed(candidate[j],p)))out.push(...arc);else out.push(b);}
 out.push(points.at(-1));return out;
}
export function makeRoadConstraint(roads,clearance=0){
 const cell=250,bins=new Map(),edgeBins=new Map(),edges=[],cache=new Map();
 const add=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
 for(const f of roads)for(const rings of f.polygons){const b=[Infinity,Infinity,-Infinity,-Infinity],rows=new Map();for(const ring of rings)for(let i=0;i<ring.length;i++){const p=ring[i];b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1]);if(!i)continue;const a=ring[i-1],e={a,b:p,x0:Math.min(a[0],p[0]),z0:Math.min(a[1],p[1]),x1:Math.max(a[0],p[0]),z1:Math.max(a[1],p[1])},id=edges.length;edges.push(e);for(let z=Math.floor(e.z0/cell);z<=Math.floor(e.z1/cell);z++){add(rows,z,e);for(let x=Math.floor(e.x0/cell);x<=Math.floor(e.x1/cell);x++)add(edgeBins,x+','+z,id);}}const feature={b,rows};for(let x=Math.floor(b[0]/cell);x<=Math.floor(b[2]/cell);x++)for(let z=Math.floor(b[1]/cell);z<=Math.floor(b[3]/cell);z++)add(bins,x+','+z,feature);}
 function inside(p){const key=p[0]+','+p[1];if(cache.has(key))return cache.get(key);let answer=false;for(const f of bins.get(Math.floor(p[0]/cell)+','+Math.floor(p[1]/cell))||[]){const b=f.b;if(p[0]<b[0]-.001||p[0]>b[2]+.001||p[1]<b[1]-.001||p[1]>b[3]+.001)continue;let hit=false,boundary=false;for(const e of f.rows.get(Math.floor(p[1]/cell))||[]){if(e.x1<p[0]-.001)continue;const a=e.a,c=e.b,dx=c[0]-a[0],dz=c[1]-a[1],len=dx*dx+dz*dz,t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len)):0;if(Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)<.001){boundary=true;break;}if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<dx*(p[1]-a[1])/dz+a[0])hit=!hit;}if(hit||boundary){answer=true;break;}}if(cache.size>20000)cache.clear();cache.set(key,answer);return answer;}
 function segmentInside(a,b){if(!inside(a)||!inside(b))return false;const dx=b[0]-a[0],dz=b[1]-a[1];for(const t of [.25,.5,.75])if(!inside([a[0]+dx*t,a[1]+dz*t]))return false;const xmin=Math.min(a[0],b[0]),xmax=Math.max(a[0],b[0]),zmin=Math.min(a[1],b[1]),zmax=Math.max(a[1],b[1]),found=new Set(),cuts=[0,1];for(let x=Math.floor(xmin/cell);x<=Math.floor(xmax/cell);x++)for(let z=Math.floor(zmin/cell);z<=Math.floor(zmax/cell);z++)for(const id of edgeBins.get(x+','+z)||[])found.add(id);for(const id of found){const e=edges[id];if(e.x1<xmin||e.x0>xmax||e.z1<zmin||e.z0>zmax)continue;const c=e.a,d=e.b,ex=d[0]-c[0],ez=d[1]-c[1],det=dx*ez-dz*ex;if(Math.abs(det)<1e-10)continue;const cx=c[0]-a[0],cz=c[1]-a[1],t=(cx*ez-cz*ex)/det,u=(cx*dz-cz*dx)/det;if(t>0&&t<1&&u>=0&&u<=1)cuts.push(t);}cuts.sort((a,b)=>a-b);for(let i=1;i<cuts.length;i++){if(cuts[i]-cuts[i-1]<1e-9)continue;const t=(cuts[i]+cuts[i-1])/2;if(!inside([a[0]+dx*t,a[1]+dz*t]))return false;}return true;}
 if(!clearance)return segmentInside;
 return(a,b)=>{if(!segmentInside(a,b))return false;const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.001)return true;const x=-dz/length*clearance,z=dx/length*clearance;return segmentInside([a[0]+x,a[1]+z],[b[0]+x,b[1]+z])&&segmentInside([a[0]-x,a[1]-z],[b[0]-x,b[1]-z]);};
}
function geographicMetres(a,b){const lat=(16.511-(a[1]+b[1])*.5/110540)*Math.PI/180,s=Math.sin(lat),e2=.00669437999014,w=Math.sqrt(1-e2*s*s),n=6378137/w,m=6378137*(1-e2)/(w*w*w),dx=(b[0]-a[0])/(111320*Math.cos(16.511*Math.PI/180))*Math.PI/180*n*Math.cos(lat),dy=(b[1]-a[1])/110540*Math.PI/180*m;return Math.hypot(dx,dy);}

// Fit the projected route extents, rather than dividing its longest span by phone width.
export function fitRouteOverview(points,aspect,fov=56,minDistance=350){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,n=Math.hypot(.12,.75,.55),d=[.12/n,.75/n,.55/n],h=Math.hypot(d[0],d[2]),right=[d[2]/h,0,-d[0]/h],up=[-d[1]*d[0]/h,h,-d[1]*d[2]/h],tan=Math.tan(fov*Math.PI/360);let distance=minDistance,radius=0;
 for(const p of points){const dx=p[0]-x,dz=p[1]-z,depth=dx*d[0]+dz*d[2],sx=dx*right[0]+dz*right[2],sy=dx*up[0]+dz*up[2];distance=Math.max(distance,depth+1.28*Math.max(Math.abs(sx)/(tan*aspect),Math.abs(sy)/tan));radius=Math.max(radius,Math.hypot(dx,dz));}
 return{target:[x,z],position:[x+d[0]*distance,d[1]*distance,z+d[2]*distance],distance,far:Math.max(28000,distance+radius*2+1000)};
}
