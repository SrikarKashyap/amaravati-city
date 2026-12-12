import {makeRoadConstraint} from './route-core.js?v=1eb2738207';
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
   let junction=Infinity;for(const p of s.road.junctions)junction=Math.min(junction,Math.hypot(px-p[0],pz-p[1]));
   const f=Math.max(0,Math.min(1,(junction-18)/32)),blend=f*f*(3-2*f);
   best={road:s.road,x:px,z:pz,ux:s.dx/s.length,uz:s.dz/s.length,distance:d,carOffset:s.road.carOffset*blend,busOffset:s.road.busOffset,walkOffset:s.road.walkOffset,junctionDistance:junction};
  }
  return best;
 }
 function lanePoint(x,z,ux,uz,kind='car'){
  const p=locate(x,z,ux,uz);if(!p)return [x,z];const offset=kind==='bus'&&p.road.reservedBusLanes?p.busOffset:p.carOffset;
  return Object.assign([p.x+uz*offset,p.z-ux*offset],{corridor:p.road.id});
 }
 function alignRoute(route,canDrive=null){
  const source=route.points,points=[],original=[];
  for(let i=1;i<source.length;i++){
   const a=source[i-1],b=source[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<.01)continue;const n=Math.max(1,Math.ceil(L/12));
   for(let j=i===1?0:1;j<=n;j++){const t=j/n,x=a[0]+dx*t,z=a[1]+dz*t,p=lanePoint(x,z,dx/L,dz/L);if(!points.length||Math.hypot(p[0]-points.at(-1)[0],p[1]-points.at(-1)[1])>.02){points.push(p);original.push([x,z]);}}
  }
  if(canDrive){for(let pass=0;pass<3;pass++){let changed=false;for(let i=1;i<points.length;i++)if((Math.hypot(points[i-1][0]-original[i-1][0],points[i-1][1]-original[i-1][1])>.02||Math.hypot(points[i][0]-original[i][0],points[i][1]-original[i][1])>.02)&&!(points[i-1].corridor&&points[i-1].corridor===points[i].corridor&&drive.has(points[i].corridor)?drive.get(points[i].corridor):canDrive)(points[i-1],points[i])){points[i-1]=original[i-1];points[i]=original[i];changed=true;}if(!changed)break;}}
  return {...route,points,roadCentrePoints:source};
 }
 return {data,segments,locate,lanePoint,alignRoute};
}

export function corridorSample(road,fraction=.5){
 let best=null;for(const line of road.lines){let length=0;for(let i=1;i<line.length;i++)length+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);if(!best||length>best.length)best={line,length};}
 const at=best.length*fraction;let travelled=0;for(let i=1;i<best.line.length;i++){const a=best.line[i-1],b=best.line[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(travelled+L>=at||i===best.line.length-1){const t=Math.max(0,Math.min(1,(at-travelled)/L));return {point:[a[0]+dx*t,a[1]+dz*t],ux:dx/L,uz:dz/L};}travelled+=L;}
}
