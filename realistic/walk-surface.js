// Intersect the map height field without raycasting millions of rendered triangles.
export function findLanding(ray,city,blocked){
 if(ray.direction.y>=-.015)return null;
 let previous=0;
 for(let t=8;t<28000;t+=Math.max(8,t*.035)){
  const x=ray.origin.x+ray.direction.x*t,z=ray.origin.z+ray.direction.z*t,h=city.ground(x,z);
  if(h!==null&&ray.origin.y+ray.direction.y*t<=h){
   let lo=previous,hi=t;for(let i=0;i<16;i++){const mid=(lo+hi)/2,mx=ray.origin.x+ray.direction.x*mid,mz=ray.origin.z+ray.direction.z*mid,mh=city.ground(mx,mz);if(mh!==null&&ray.origin.y+ray.direction.y*mid<=mh)hi=mid;else lo=mid;}
   const px=ray.origin.x+ray.direction.x*hi,pz=ray.origin.z+ray.direction.z*hi;
   if(blocked(px,pz)||[[-.8,0],[.8,0],[0,-.8],[0,.8]].some(([dx,dz])=>blocked(px+dx,pz+dz)))return null;
   return [px,pz];
  }previous=t;
 }return null;
}
