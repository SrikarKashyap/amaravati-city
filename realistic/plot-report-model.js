import {formatTrip,DRIVE_TIME_HINT} from './drive-time.js';
import {SQYD,escapeHTML as esc,dimensions} from './plot-tools-core.js';
import {boundsOf,makeGISIndex} from './address-map.js';
const SCALE=111320*Math.cos(16.511*Math.PI/180);
export const gpsFor=([x,z])=>({lon:80.607+x/SCALE,lat:16.511-z/110540});
const mercator=p=>{const {lon,lat}=gpsFor(p);return[lon*Math.PI/180*6378137,Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*6378137];};
export function satelliteTiles(url){
 const bbox=new URL(url).searchParams.get('bbox')?.split(',').map(Number);if(!bbox||bbox.length!==4||!bbox.every(Number.isFinite))return[];
 const [xmin,ymin,xmax,ymax]=bbox,w=xmax-xmin,h=ymax-ymin;if(w<=0||h<=0)return[];
 const half=Math.PI*6378137,zoom=Math.max(1,Math.min(18,Math.floor(Math.log2(half*2/(Math.max(w/960,h/600)*256))))),span=half*2/2**zoom,tiles=[];
 for(let x=Math.floor((xmin+half)/span);x<=Math.floor((xmax+half)/span);x++)for(let y=Math.floor((half-ymax)/span);y<=Math.floor((half-ymin)/span);y++){
  const path='/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+zoom+'/'+y+'/'+x;
  tiles.push({url:'https://server.arcgisonline.com'+path,fallback:'https://services.arcgisonline.com'+path,left:(x*span-half-xmin)/w*100,top:(ymax-(half-y*span))/h*100,width:span/w*100,height:span/h*100});
 }return tiles;
}
export function satelliteView(plot){
 const rings=plot.rings.map(r=>r.map(mercator)),points=rings.flat(),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
 const h=Math.max(250,(Math.max(...ys)-Math.min(...ys))*3,(Math.max(...xs)-Math.min(...xs))*3/1.6),w=h*1.6,bbox=[cx-w/2,cy-h/2,cx+w/2,cy+h/2],xy=p=>[(p[0]-bbox[0])/w*960,(bbox[3]-p[1])/h*600];
 const url=new URL('https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export');for(const[k,v]of Object.entries({bbox:bbox.join(','),bboxSR:'3857',imageSR:'3857',size:'960,600',format:'jpg',f:'image'}))url.searchParams.set(k,v);
 return{url:url.href,path:rings.map(r=>'M'+r.map(p=>xy(p).join(',')).join('L')+'Z').join(''),pin:xy(mercator(plot.point)),gps:gpsFor(plot.point)};
}
export function clipReportRing(ring,bounds){
 let points=ring.slice();for(const[axis,value,side]of [[0,bounds[0],1],[0,bounds[2],-1],[1,bounds[1],1],[1,bounds[3],-1]]){
  const input=points;points=[];if(!input.length)break;let a=input.at(-1),insideA=(a[axis]-value)*side>=0;
  for(const b of input){const insideB=(b[axis]-value)*side>=0;if(insideA!==insideB){const t=(value-a[axis])/(b[axis]-a[axis]);points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}if(insideB)points.push(b);a=b;insideA=insideB;}
 }return points.length>=3?points:[];
}
export function createContextMaps(data){
 let layers;
 return (plot,{route=null}={})=>{
  layers??=['parcels','greens','blue','roads'].map(key=>({key,index:makeGISIndex(data[key].map(p=>({polygons:p.polygons,bounds:boundsOf(p.polygons.flat())})))}));
  const points=[...plot.rings.flat(),...(route?.points||[])],xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2,aspect=route?3:1.6,viewHeight=route?320:600,h=Math.max(440,(Math.max(...xs)-Math.min(...xs))*2.5/aspect,(Math.max(...zs)-Math.min(...zs))*2.5),w=h*aspect,b=[cx-w/2,cz-h/2,cx+w/2,cz+h/2];
  const xy=p=>[((p[0]-b[0])/w*960).toFixed(1),((p[1]-b[1])/h*viewHeight).toFixed(1)],path=rings=>rings.map(r=>clipReportRing(r,b)).filter(r=>r.length).map(r=>'M'+r.map(p=>xy(p).join(',')).filter((p,i,a)=>!i||p!==a[i-1]).join('L')+'Z').join(''),colors={parcels:'#e6e7e2',greens:'#dce6d3',blue:'#b6d7de',roads:'#fff'};
  let svg='<svg viewBox="0 0 960 '+viewHeight+'" role="img" aria-label="'+(route?'Road route and surrounding streets':'Plot location and surrounding streets')+'"><rect width="960" height="'+viewHeight+'" fill="#f1f0e9"/>';
  for(const layer of layers)for(const f of layer.index.query(b).slice(0,700))for(const rings of f.polygons)svg+='<path d="'+path(rings)+'" fill="'+colors[layer.key]+'" fill-rule="evenodd" stroke="#c6ceca" stroke-width=".7"/>';
  let markers='';if(route?.points?.length){const line=route.points.map(p=>xy(p).join(',')).join(' ');svg+='<polyline points="'+line+'" fill="none" stroke="white" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><polyline points="'+line+'" fill="none" stroke="#157da6" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>';for(const[label,point]of [['A',plot.point],['B',route.points.at(-1)]]){const p=xy(point);markers+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="15" fill="#1d3d45" stroke="white" stroke-width="3"/><text x="'+p[0]+'" y="'+(Number(p[1])+6)+'" text-anchor="middle" font-size="17" fill="white">'+label+'</text>';}}
  const scaleMetres=10**Math.floor(Math.log10(w/6));
  svg+='<path d="'+path(plot.rings)+'" fill="#ba8c4244" fill-rule="evenodd" stroke="#9f6e27" stroke-width="4"/>'+markers+'<text x="905" y="40" font-size="23" fill="#203a3c">N ↑</text><rect x="24" y="'+(viewHeight-30)+'" width="'+(scaleMetres/w*960)+'" height="5" fill="#203a3c"/><text x="24" y="'+(viewHeight-40)+'" font-size="18" fill="#203a3c">' +scaleMetres+' m</text></svg>';return svg;
 };
}

export function comparisonTable(rows,destination=''){
 const fields=[['Village',r=>r.village],['Plot area',r=>Math.round(r.area/SQYD).toLocaleString('en-IN')+' sq yd / '+Math.round(r.area).toLocaleString('en-IN')+' m²'],['Dimensions',dimensions],['Mapped zone',r=>r.zone||'Not recorded'],['GPS location',r=>r.gps?r.gps.lat.toFixed(6)+'° N, '+r.gps.lon.toFixed(6)+'° E':'—']];
 if(rows.some(r=>r.route?.distance))fields.push(['Distance'+(destination?' to '+destination:''),r=>r.route?.distance?formatTrip(r.route.distance,r.route.driveTime):'—']);
 return '<div class="report-comparison-table"><table><thead><tr><th>Property</th>'+rows.map((r,i)=>'<th><a href="#plot-report-'+i+'">'+esc(r.code)+'</a></th>').join('')+'</tr></thead><tbody>'+fields.map(([label,value])=>'<tr><th>'+esc(label)+'</th>'+rows.map(r=>'<td'+(label.startsWith('Distance')?' title="'+esc(DRIVE_TIME_HINT)+'"':'')+'>'+esc(value(r))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
