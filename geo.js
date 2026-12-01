export function pointInRing(x,z,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
export function contains(site,x,z){if(site.bounds){const[a,b,c,d]=site.bounds;if(x<a||x>c||z<b||z>d)return false}return site.polygons?.some(poly=>pointInRing(x,z,poly[0])&&!poly.slice(1).some(h=>pointInRing(x,z,h)))||false}
export function distanceToSite(site,x,z){return site.world?Math.hypot(x-site.world[0],z-site.world[1]):Infinity}
export function siteCentre(site){return site.world||[0,0]}
export function sourceDate(date){if(!date)return 'Date not published';const d=new Date(date);return Number.isNaN(d.getTime())?date:d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
export function safeUrl(url){try{const u=new URL(url,location.href);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
