export const SQYD=.83612736;
export const feet=value=>Number.isFinite(Number(value))?(Number(value)/.3048).toFixed(1):'—';
export const dimensions=r=>r.width+' × '+r.depth+' m · '+feet(r.width)+' × '+feet(r.depth)+' ft';
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const bearingName=b=>['N','NE','E','SE','S','SW','W','NW'][Math.round(b/45)%8];
export function cleanSaved(value){if(!Array.isArray(value))return[];const seen=new Set();return value.filter(p=>p&&typeof p.code==='string'&&/^[A-Z0-9-]{3,80}$/.test(p.code)&&!seen.has(p.code)&&seen.add(p.code)).slice(0,100).map(p=>({code:p.code,note:String(p.note||'').slice(0,2000),price:Number.isFinite(Number(p.price))&&Number(p.price)>0?Number(p.price):null}));}
export function shareURL(base,codes,tab='compare'){const u=new URL(base);u.search='';u.hash='';u.searchParams.set('plots',codes.filter(c=>/^[A-Z0-9-]{3,80}$/.test(c)).slice(0,4).join(','));u.searchParams.set('plotTool',tab);u.searchParams.set('development','confirmed');return u.href;}
export function parcelSVG(r){
 if(!r?.rings?.length)return'';const points=r.rings.flat(),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),minX=Math.min(...xs),minZ=Math.min(...zs),w=Math.max(...xs)-minX,h=Math.max(...zs)-minZ,scale=180/Math.max(w,h,1),xy=p=>[30+(p[0]-minX)*scale,35+(p[1]-minZ)*scale];
 const path=r.rings.map(r=>'M'+r.map(p=>xy(p).join(',')).join('L')+'Z').join('');let svg='<svg class="parcel-diagram" role="img" aria-label="Plot boundary and north arrow" viewBox="0 0 260 260"><text x="239" y="20">N ↑</text><path d="'+path+'" fill="#dbe6b51c" fill-rule="evenodd" stroke="#dae6b4" stroke-width="2"/>';
 svg+='<text x="130" y="233" text-anchor="middle">'+escapeHTML(r.width)+' × '+escapeHTML(r.depth)+' m</text><text x="130" y="251" text-anchor="middle">'+feet(r.width)+' × '+feet(r.depth)+' ft</text></svg>';return svg;
}

export function routeSVG(route){if(!route?.points?.length)return'';const xs=route.points.map(p=>p[0]),zs=route.points.map(p=>p[1]),x0=Math.min(...xs),z0=Math.min(...zs),scale=Math.min(230/Math.max(1,Math.max(...xs)-x0),140/Math.max(1,Math.max(...zs)-z0)),points=route.points.map(p=>[15+(p[0]-x0)*scale,25+(p[1]-z0)*scale]);return '<svg class="route-diagram" role="img" aria-label="Road route map" viewBox="0 0 270 185"><text x="240" y="15">N ↑</text><polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="#008bb3" stroke-width="3"/>'+[points[0],points.at(-1)].map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="4" fill="#173d45"/>').join('')+'</svg>';}
