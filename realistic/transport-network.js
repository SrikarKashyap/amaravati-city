import {makeRoadConstraint,roundRoadCorners} from './route-core.js?v=1eb2738207';
// All positions come from retained CRDA centre lines. This module chooses lanes,
// not alignments; the source navigation graph remains untouched.
export function makeTransportNetwork(data){
 const cells=new Map(),size=250,segments=[],drive=new Map(data.corridors.filter(r=>r.drivePolygons).map(r=>[r.id,makeRoadConstraint(r.drivePolygons.map(p=>({polygons:[p]})),.95)]));
 for(const road of data.corridors)for(const line of road.lines)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.01)continue;
  const s={a,b,dx,dz,length,road},id=segments.length;segments.push(s);
  for(let x=Math.floor((Math.min(a[0],b[0])-road.rowM)/size);x<=Math.floor((Math.max(a[0],b[0])+road.rowM)/size);x++)for(let z=Math.floor((Math.min(a[1],b[1])-road.rowM)/size);z<=Math.floor((Math.max(a[1],b[1])+road.rowM)/size);z++){const k=x+','+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(id);}
 }
 function locate(x,z,ux=0,uz=0){
  let best=null;
  for(const id of cells.get(Math.floor(x/size)+','+Math.floor(z/size))||[]){
   const s=segments[id],t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/(s.length*s.length))),px=s.a[0]+s.dx*t,pz=s.a[1]+s.dz*t,d=Math.hypot(x-px,z-pz);
   if(d>s.road.rowM/2||best&&d>=best.distance)continue;
   if((ux||uz)&&Math.abs((ux*s.dx+uz*s.dz)/s.length)<.65)continue;
   best={road:s.road,x:px,z:pz,ux:s.dx/s.length,uz:s.dz/s.length,distance:d,carOffset:s.road.carOffset,busOffset:s.road.busOffset,walkOffset:s.road.walkOffset};
  }
  return best;
 }
 // A crossing on its own never changes the travel lane. Use the road normal,
 // so small heading differences in a sampled route do not steer the vehicle.
 function lanePoint(x,z,ux,uz,kind='car'){
  const p=locate(x,z,ux,uz);
  if(!p)return [x,z];
  const dot=ux*p.ux+uz*p.uz;
  const offset=kind==='bus'&&p.road.reservedBusLanes?p.busOffset:p.carOffset;
  if(Math.abs(dot)<.965||Math.abs((x-p.x)*p.ux+(z-p.z)*p.uz)>.25)return [x,z];
  const side=Math.sign(dot)*offset;
  return Object.assign([p.x+p.uz*side,p.z-p.ux*side],{corridor:p.road.id});
 }
 function alignRoute(route,canDrive=null){
  const source=route.points;
  if(source.length<2)return {...route,roadCentrePoints:source};
  const original=[],lanes=[],at=[],arms=[];
  let travelled=0;
  for(let i=1;i<source.length;i++){
   const a=source[i-1],b=source[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
   if(L<.001)continue;
   const n=Math.ceil(L/12);
   const start=Math.max(0,original.length-1);
   if(L>=24)arms.push({start,end:start+n,x:dx/L,z:dz/L});
   for(let j=original.length?1:0;j<=n;j++){
    const t=j/n,x=a[0]+dx*t,z=a[1]+dz*t;
    original.push([x,z]);lanes.push(lanePoint(x,z,dx/L,dz/L));at.push(travelled+L*t);
   }
   travelled+=L;
  }
  if(!lanes.some(p=>p.corridor))return {...route,roadCentrePoints:source};
  // Only ease back to the routed turning arc where we actually leave a
  // carriageway. The same rule handles a divided road narrowing to one lane.
  const points=original.slice();
  for(let start=0;start<lanes.length;){
   const id=lanes[start].corridor;
   if(!id){start++;continue;}
   let end=start;
   while(end+1<lanes.length&&lanes[end+1].corridor===id)end++;
   const entry=start?at[start]:-Infinity,exit=end+1<lanes.length?at[end]:Infinity;
   // A short connector between two turns has no sustained lane change.
   if(exit-entry<76){start=end+1;continue;}
   for(let i=start;i<=end;i++){
    const t=Math.min(1,Math.min(at[i]-entry,exit-at[i])/38);
    if(t<=0)continue;
    const w=t*t*(3-2*t),p=original[i],q=lanes[i];
    points[i]=Object.assign([p[0]+w*(q[0]-p[0]),p[1]+w*(q[1]-p[1])],{corridor:id});
   }
   start=end+1;
  }
  // If a proposed segment leaves the pavement, restore its GIS samples and
  // recheck both adjacent connections, including the preceding one.
  if(canDrive)for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   if(a===original[i-1]&&b===original[i])continue;
   const valid=(a.corridor&&a.corridor===b.corridor&&drive.get(a.corridor))||canDrive;
   if(valid(a,b))continue;
   points[i-1]=original[i-1];points[i]=original[i];
   i=Math.max(0,i-2);
  }
  return {...route,points:canDrive?joinTurns(points,arms,at,canDrive):points,roadCentrePoints:source};
 }
 return {data,segments,locate,lanePoint,alignRoute};
}

// At a real corner, intersect the two travel lanes rather than steering
// back to the median first. Only replace a short bend between straight arms
// when its entire new path (including the arc) clears the mapped pavement.
function joinTurns(points,arms,at,canDrive){
 let cursor=0;
 const joined=[];
 for(let i=1;i<arms.length;i++){
  const left=arms[i-1],right=arms[i];
  if(at[right.start]-at[left.end]>20)continue;
  const det=left.x*right.z-left.z*right.x;
  if(Math.abs(det)<.57||left.x*right.x+left.z*right.z<-.55)continue;
  let a=left.end,b=right.start;
  while(a>left.start&&at[left.end]-at[a]<52)a--;
  while(b<right.end&&at[b]-at[right.start]<52)b++;
  if(!points[a].corridor&&!points[b].corridor)continue;
  // A local street only needs enough lead-in for the turn radius.
  if(!points[a].corridor)a=left.end-2;
  if(!points[b].corridor)b=right.start+2;
  if(a<cursor||a<=left.start||b>=right.end)continue;
  const p=points[a],q=points[b];
  const dx=q[0]-p[0],dz=q[1]-p[1];
  const run=(dx*right.z-dz*right.x)/det,rise=(left.x*dz-left.z*dx)/det;
  if(run<5||rise<5||run>90||rise>90)continue;
  const corner=[p[0]+left.x*run,p[1]+left.z*run];
  const curve=roundRoadCorners([p,corner,q],canDrive);
  if(curve.length===3)continue;
  // roundRoadCorners validates the arc and both connections.
  for(let j=cursor;j<a;j++)joined.push(points[j]);
  joined.push(...curve.slice(0,-1));cursor=b;
 }
 return cursor?joined.concat(points.slice(cursor)):points;
}

export function corridorSample(road,fraction=.5){
 let best=null;for(const line of road.lines){let length=0;for(let i=1;i<line.length;i++)length+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);if(!best||length>best.length)best={line,length};}
 const at=best.length*fraction;let travelled=0;for(let i=1;i<best.line.length;i++){const a=best.line[i-1],b=best.line[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(travelled+L>=at||i===best.line.length-1){const t=Math.max(0,Math.min(1,(at-travelled)/L));return {point:[a[0]+dx*t,a[1]+dz*t],ux:dx/L,uz:dz/L};}travelled+=L;}
}
