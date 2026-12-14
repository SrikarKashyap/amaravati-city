import {createDriveTimeEstimator} from './drive-time.js?v=ad6f989cb8';
import {makeRouter,toWorld} from './route-core.js?v=b74fe5631e';
const dataVersion=new URL(import.meta.url).searchParams.get('v')||'1';
let indexPromise,routerPromise;const shards=new Map();
async function load(path){const r=await fetch(path+'?v='+dataVersion);if(!r.ok)throw Error('Data unavailable. Try again.');let bytes=new Uint8Array(await r.arrayBuffer());if(bytes[0]===31&&bytes[1]===139)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());return JSON.parse(new TextDecoder().decode(bytes));}
const index=()=>indexPromise??=load('../data/plot-tools.json.gz').then(d=>{d.byCode=new Map(d.rows.map(r=>[r[0],r]));return d;}).catch(e=>{indexPromise=null;throw e;});
const router=()=>routerPromise??=Promise.all([load('../data/navigation-graph.json.gz'),load('../data/navigation-pavement.json.gz'),load('../data/drive-time-context.json.gz')]).then(([data,pavement,context])=>{const result=makeRouter(data,{roads:pavement.surfaces.map(p=>({polygons:[p]}))});result.estimateDriveTime=createDriveTimeEstimator(context).estimate;return result;}).catch(e=>{routerPromise=null;throw e;});
function decode(d,r){return{code:r[0],point:[r[1],r[2]],village:d.villages[r[3]],category:r[4],area:r[5],areaBasis:r[6]?'CRDA field':'GIS boundary',width:r[7],depth:r[8],frontages:r[9].map(f=>({edge:[[f[0],f[1]],[f[2],f[3]]],length:f[4],roadWidth:f[5],bearing:f[6]})),corner:Boolean(r[10]),zone:d.zones[r[11]],use:d.uses[r[12]],fsi:r[13],surroundings:r[14].map(i=>d.zones[i])};}
function endpoint(r){return{name:r.code||r.name,point:r.point};}
async function details(codes){const d=await index();return Promise.all(codes.map(async code=>{const row=d.byCode.get(code);if(!row)return null;const r=decode(d,row);const prefix=code.split('-')[0];if(!shards.has(prefix)&&shards.size>=4)shards.delete(shards.keys().next().value);if(!shards.has(prefix))shards.set(prefix,load('../data/plots/'+prefix+'.json.gz').catch(e=>{shards.delete(prefix);throw e;}));const raw=(await shards.get(prefix)).find(p=>p[0]===code);return{...r,rings:raw?.[1].map(r=>r.map(toWorld))};}));}
let latestSearch=0;
self.onmessage=async({data:{id,type,payload}})=>{try{
 let result;
 if(type==='facts')result=await details(payload);
 if(type==='search'){
  latestSearch=id;const d=await index(),q=payload;let rows=d.rows.filter(r=>(!q.village||d.villages[r[3]]===q.village)&&(!q.use||d.uses[r[12]]===q.use)&&(!q.minArea||r[5]/.83612736>=q.minArea)&&(!q.maxArea||r[5]/.83612736<=q.maxArea)&&(!q.corner||r[10])&&(!q.minRoad||r[9].some(f=>f[5]>=q.minRoad))&&(!q.facing||r[9].some(f=>['N','NE','E','SE','S','SW','W','NW'][Math.round(f[6]/45)%8]===q.facing)));
  rows.sort((a,b)=>a[5]-b[5]||a[0].localeCompare(b[0]));
  const matched=rows.length;
  if(q.destination&&q.maxKm){const rt=await router(),out=[];rows=rows.filter(r=>Math.hypot(r[1]-q.destination.point[0],r[2]-q.destination.point[1])<=q.maxKm*1000).map(r=>decode(d,r)).sort((a,b)=>Math.hypot(a.point[0]-q.destination.point[0],a.point[1]-q.destination.point[1])-Math.hypot(b.point[0]-q.destination.point[0],b.point[1]-q.destination.point[1]));const candidates=rows.length;for(let i=0;i<rows.length;i++){if(id!==latestSearch)return;const r=rows[i];try{const route=rt.route(endpoint(r),q.destination);if(route.distanceM<=q.maxKm*1000)out.push({...r,roadDistance:route.distanceM,driveTime:rt.estimateDriveTime(route)});}catch{}if(i%40===0)await new Promise(r=>setTimeout(r,0));if(out.length>=50)break;}result={rows:out,matched,candidates,limited:out.length===50};}
  else result={rows:rows.slice(0,50).map(r=>decode(d,r)),matched,limited:rows.length>50};
 }
 if(type==='options'){const d=await index();result={villages:[...d.villages].sort(),uses:[...d.uses].sort(),count:d.rows.length};}
 if(type==='routes'){
  const rt=await router();result=[];for(const pair of payload){try{const r=rt.route(pair.from,pair.to);result.push({key:pair.key,distance:r.distanceM,driveTime:rt.estimateDriveTime(r),access:r.startAccess+r.endAccess,points:r.points});}catch(e){result.push({key:pair.key,error:e.message});}}
 }
 self.postMessage({id,result});
 }catch(e){self.postMessage({id,error:e.message||'Could not load plot tools.'});}};
