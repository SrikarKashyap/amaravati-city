import * as T from 'three';

import {ZONE_COLOURS,zoneKey,zoneColour} from './zone-style.js';

export function zoneTriangles(polygon,ground=()=>0){
 if(polygon[0].length<4)return[];
 const contour=polygon[0].map(([x,z])=>new T.Vector2(x,z)),holes=polygon.slice(1).map(r=>r.map(([x,z])=>new T.Vector2(x,z))),faces=T.ShapeUtils.triangulateShape(contour,holes);
 const points=[...contour,...holes.flat()],positions=[];
 for(const face of faces)for(const index of face){const v=points[index];positions.push(v.x,(ground(v.x,v.y)||0)+1,v.y);}return positions;
}
export function installZoneLayer({scene,city,data,onChange=()=>{}}){
 const records=[...data.parcels,...data.greens],root=new T.Group();root.name='CRDA land-use zones';root.visible=false;scene.add(root);
 const toggle=document.querySelector('#zones-toggle'),legend=document.createElement('section');legend.id='zone-legend';legend.hidden=true;legend.setAttribute('aria-label','Land-use zones');
 legend.innerHTML='<div><strong>Zones</strong><button type="button" aria-label="Hide zones">×</button></div><label class="sr-only" for="zone-filter">Zone filter</label><select id="zone-filter"><option value="">All zones</option></select><details><summary>Legend</summary><div class="zone-swatches"></div></details><p class="zone-layer-status" role="status"></p>';
 document.body.append(legend);const filter=legend.querySelector('select'),status=legend.querySelector('[role=status]');let enabled=false,built=false,building=null,filterValue='';
 const zones=[...new Set(records.filter(p=>p.zone).map(zoneKey))].sort();for(const zone of zones){const option=document.createElement('option');option.value=option.textContent=zone;filter.append(option);}
 for(const[k,[name,color]]of Object.entries(ZONE_COLOURS)){if(!records.some(p=>p.kind===k))continue;const swatch=document.createElement('span');const dot=document.createElement('i');dot.style.background=color;swatch.append(dot,document.createTextNode(name));legend.querySelector('.zone-swatches').append(swatch);}
 const apply=()=>{root.visible=enabled;for(const mesh of root.children)mesh.visible=!filterValue||mesh.userData.zone===filterValue;legend.hidden=!enabled;toggle.checked=enabled;document.body.classList.toggle('zones-visible',enabled);onChange({enabled,filter:filterValue});};
 async function build(){if(built)return;if(building)return building;building=(async()=>{
  status.textContent='Loading zones…';const groups=new Map();let began=performance.now();
  for(const p of records){if(!p.zone)continue;const key=zoneKey(p);if(!groups.has(key))groups.set(key,{kind:p.kind,positions:[]});const dest=groups.get(key).positions;
   for(const polygon of p.polygons){const vertices=zoneTriangles(polygon,(x,z)=>city.ground(x,z));for(const v of vertices)dest.push(v);}
   if(performance.now()-began>8){await new Promise(resolve=>setTimeout(resolve,0));began=performance.now();}
  }
  for(const[zone,{kind,positions}]of groups){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:zoneColour({kind}),transparent:true,opacity:.48,side:T.DoubleSide,depthWrite:false,depthTest:false,toneMapped:false}));mesh.userData.zone=zone;mesh.renderOrder=80;root.add(mesh);}
  built=true;status.textContent='';apply();
 })().catch(error=>{building=null;status.textContent='Zones could not load. Toggle to retry.';console.error('Zone layer',error);});return building;}
 function set(value){enabled=Boolean(value);apply();if(enabled)void build();}
 toggle.onchange=()=>set(toggle.checked);legend.querySelector('button').onclick=()=>set(false);filter.onchange=()=>{filterValue=filter.value;apply();};
 return{set,get enabled(){return enabled;},get filter(){return filterValue;},get built(){return built;},get root(){return root;},dispose(){root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});scene.remove(root);legend.remove();}};
}
