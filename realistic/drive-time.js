import {roadDirections} from './route-core.js';
export const DRIVE_TIME_SETTINGS=Object.freeze({localKmh:40,mainKmh:50,majorKmh:60,turnSeconds:8,uturnSeconds:20,junctionSeconds:12});
export const DRIVE_TIME_HINT='Estimated drive time: assumed 40/50/60 km/h by road type, plus turns and junctions. No live traffic.';
export function formatDriveTime(estimate){if(!estimate||!Number.isFinite(estimate.seconds))return'';const minutes=Math.max(estimate.seconds>0?1:0,Math.round(estimate.seconds/60));return minutes>=60?'~'+Math.floor(minutes/60)+' hr'+(minutes%60?' '+minutes%60+' min':''):'~'+minutes+' min';}
export function formatTrip(distance,estimate){const label=distance>=1000?(distance/1000).toFixed(2)+' km':Math.round(distance)+' m',time=formatDriveTime(estimate);return label+(time?' · '+time:'');}
export function createDriveTimeEstimator({corridors=[],junctions=[]}={},settings=DRIVE_TIME_SETTINGS){
 const cell=250,segments=new Map(),junctionGrid=new Map();
 const insert=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
 for(const road of corridors)for(const line of road.lines||[])for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.01)continue;const radius=(road.rowM||20)/2+3,kind=road.section==='seed'||road.section==='major'||road.rowM>=60?'major':'main',segment={a,b,dx,dz,length,radius,kind};
  for(let x=Math.floor((Math.min(a[0],b[0])-radius)/cell);x<=Math.floor((Math.max(a[0],b[0])+radius)/cell);x++)for(let z=Math.floor((Math.min(a[1],b[1])-radius)/cell);z<=Math.floor((Math.max(a[1],b[1])+radius)/cell);z++)insert(segments,x+','+z,segment);
 }
 for(const j of junctions)if(Number.isFinite(j[0])&&Number.isFinite(j[1]))insert(junctionGrid,Math.floor(j[0]/cell)+','+Math.floor(j[1]/cell),j);
 function roadKind(x,z,ux,uz){let kind='local',best=Infinity;for(const s of segments.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[]){if(Math.abs((ux*s.dx+uz*s.dz)/s.length)<.7)continue;const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/s.length**2)),d=Math.hypot(x-s.a[0]-s.dx*t,z-s.a[1]-s.dz*t);if(d<=s.radius&&d<best){best=d;kind=s.kind;}}return kind;}
 function estimate(route){
  const points=route.roadCentrePoints||route.points,distance=route.distanceM??route.distance;if(!points?.length||!points.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))||!Number.isFinite(distance)||distance<0)return null;
  const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1])),worldLength=lengths.reduce((a,b)=>a+b,0),speedDistances={local:0,main:0,major:0},passed=[];
  if(worldLength<.001)return distance===0?{seconds:0,minutes:0,drivingSeconds:0,turns:0,junctions:0,speedDistances,model:'assumed-road-speeds-v1'}:null;
  let travelled=0;
  for(let i=0;i<lengths.length;i++){const a=points[i],b=points[i+1],L=lengths[i];if(L<.001)continue;const ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,n=Math.max(1,Math.ceil(L/15));
   for(let step=0;step<n;step++){const t=(step+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;speedDistances[roadKind(x,z,ux,uz)]+=distance*(L/n)/worldLength;
    const at=travelled+L*t;if(at<25||worldLength-at<25)continue;const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
    for(let gx=cx-1;gx<=cx+1;gx++)for(let gz=cz-1;gz<=cz+1;gz++)for(const j of junctionGrid.get(gx+','+gz)||[]){if(Math.hypot(x-j[0],z-j[1])<=Math.max(14,j[2]||0)+4&&!passed.some(p=>Math.hypot(p[0]-j[0],p[1]-j[1])<35))passed.push(j);}
   }travelled+=L;
  }
  const turns=roadDirections(points).steps.filter(s=>s.kind!=='head'),turnDelay=turns.reduce((n,t)=>n+(t.kind==='uturn'?settings.uturnSeconds:settings.turnSeconds),0),junctionDelay=passed.length*settings.junctionSeconds,drivingSeconds=Object.entries(speedDistances).reduce((n,[kind,metres])=>n+metres/(settings[kind+'Kmh']/3.6),0),seconds=drivingSeconds+turnDelay+junctionDelay;
  return{seconds,minutes:Math.max(1,Math.round(seconds/60)),drivingSeconds,turnDelay,junctionDelay,turns:turns.length,junctions:passed.length,speedDistances,model:'assumed-road-speeds-v1'};
 }
 return{estimate};
}
