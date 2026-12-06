import {insideRing} from './urban.js';
export function makeNaturalWaterMask(data){
 const polygons=data.polygons.map(rings=>{const outer=rings[0],bounds=[Math.min(...outer.map(p=>p[0])),Math.min(...outer.map(p=>p[1])),Math.max(...outer.map(p=>p[0])),Math.max(...outer.map(p=>p[1]))];return{rings,bounds};});
 const bins=new Map();for(const p of polygons)for(let x=Math.floor(p.bounds[0]/500);x<=Math.floor(p.bounds[2]/500);x++)for(let z=Math.floor(p.bounds[1]/500);z<=Math.floor(p.bounds[3]/500);z++){const key=x+':'+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(p);}
 return(x,z)=>(bins.get(Math.floor(x/500)+':'+Math.floor(z/500))||[]).some(p=>x>=p.bounds[0]&&x<=p.bounds[2]&&z>=p.bounds[1]&&z<=p.bounds[3]&&insideRing(x,z,p.rings[0])&&!p.rings.slice(1).some(r=>insideRing(x,z,r)));
}
