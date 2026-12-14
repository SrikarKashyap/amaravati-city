import {fitPlotView} from './plot-view.js';
import {createDriveTimeEstimator,formatTrip,DRIVE_TIME_HINT} from './drive-time.js';
import {createPlotPicker} from './plot-inspect.js';
import {installAddressMap,pointInGISPolygon} from './address-map.js?v=2d210a3650';
import * as T from 'three';
import {makeRouter,toWorld,makeJourney,distance,roadDirections,fitRouteOverview} from './route-core.js?v=b74fe5631e';

export function installNavigation({scene,camera,controls,city,groups,showPanel,prepare,loadJSON,loadGzip,mapData,carriageways=null,getTransport=null,isPlaceVisible=()=>true,pickIn3D=null,onExplore=null,districts=[],focusPlace=null}){
 const $=s=>document.querySelector(s),root=new T.Group();root.name='Plot lookup and GIS road navigation';scene.add(root);
 const eligible=groups.filter(r=>!r.unlocated&&r.site.kind!=='district-amenity'),searchable=[...groups.filter(r=>!r.unlocated),...districts.map(d=>({site:{id:d.id,name:d.name,world:[d.e,d.s],kind:'district'}}))],byName=new Map(searchable.map(r=>[r.site.name.toLowerCase(),r]));let areasPromise=null,explorerEndpoint=null,explorerToken=0,explorerTimer=null,exploring=false;
 for(const r of searchable){const option=document.createElement('option');option.value=r.site.name;$('#route-places').append(option);}
 let routerPromise=null,manifestPromise=null,route=null,journey=null,playing=false,travel=0,journeyMode='aerial',saved=null,routeGroup=null,lookups=[null,null],requestIds=[0,0],drawn=[null,null],routeToken=0;const shards=new Map(),labels=[];
 const pickPlot=createPlotPicker({loadJSON,loadGzip});
 const gis=installAddressMap({data:mapData,loadJSON,loadGzip,places:eligible.map(r=>destination(r)),onInspect:point=>inspectPoint(point,true),onPick:handleMapPick,onCancelPick:()=>showPanel.back?.(),on3D(){showPanel('navigation');if(route)overview();else if(lookups.some(Boolean))frameEndpoint(lookups.find(Boolean));}});
 const routeCar=makeCar();routeCar.visible=false;root.add(routeCar);
 const endpoints=[{input:$('#route-from'),result:$('#route-from-result')},{input:$('#route-to'),result:$('#route-to-result')}],timers=[null,null],pending=[false,false],pendingValues=[null,null],resolvedValues=[null,null],errors=[null,null];
 const normalize=value=>value.trim().replace(/[\u2010-\u2015\u2212]/g,'-').replace(/\s*-\s*/g,'-').toUpperCase();
 const km=value=>value>=1000?(value/1000).toFixed(2)+' km':Math.round(value)+' m';
 function status(message,error=false){$('#route-status').textContent=message;$('#route-status').classList.toggle('route-error',error);}
 function remove(group){if(!group)return;root.remove(group);group.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});}
 function stop(restore=true){if(!journey)return;playing=false;journey=null;routeStyle(false);routeCar.visible=false;if(routeGroup)for(const o of routeGroup.children)if(o.userData.routeEndpoint)o.visible=true;$('#journey-controls').hidden=true;document.body.classList.remove('route-journey');controls.enabled=true;if(restore&&saved){camera.position.copy(saved.position);controls.target.copy(saved.target);controls.update();}saved=null;}
 function clearRoute(){routeToken++;stop();remove(routeGroup);routeGroup=null;route=null;$('#route-result').hidden=true;$('#route-directions').hidden=true;$('#calculate-route').hidden=false;gis.set(lookups,null);}
 function clearEndpoint(i){clearTimeout(timers[i]);pending[i]=false;errors[i]=null;pendingValues[i]=resolvedValues[i]=null;$('#locate-'+(i?'to':'from')).hidden=true;endpoints[i].input.removeAttribute('aria-invalid');endpoints[i].input.setAttribute('aria-busy','false');requestIds[i]++;lookups[i]=null;endpoints[i].result.replaceChildren();remove(drawn[i]);drawn[i]=null;clearRoute();$('#calculate-route').disabled=true;}
 function reset(){showPanel.reset?.();setToolsOverlay({});stop(false);explorerToken++;clearTimeout(explorerTimer);explorerEndpoint=null;onExplore?.(null);remove(drawn[2]);drawn[2]=null;$('#explorer-address').value='';$('#explorer-details').replaceChildren();$('#explorer-directions').hidden=true;$('#explorer-status').textContent='';$('#explorer-form button[type=submit]').hidden=false;explorerMode(false);for(let i=0;i<2;i++){endpoints[i].input.value='';clearEndpoint(i);}gis.cancelPick();gis.set(lookups,null);$('#directions-list').replaceChildren();$('#road-distance').textContent='';$('#road-route-names').textContent='';$('#road-access').textContent='';$('#clear-route').hidden=true;readiness();}
 function frameEndpoint(endpoint){
  prepare();
  const [x,z]=endpoint.point,y=city.ground(x,z)||0,coords=endpoint.rings?.flat()||[];
  const panel=document.querySelector('.panel:not([hidden])');
  if(coords.length&&panel&&document.body.dataset.design==='civic'&&innerWidth<=1100){
   frameInMap(coords,panel,y,95);return;
  }
  const xs=coords.map(p=>p[0]),zs=coords.map(p=>p[1]),spanX=xs.length?Math.max(...xs)-Math.min(...xs):0,spanZ=zs.length?Math.max(...zs)-Math.min(...zs):0,kind=endpoint.record?.site.kind,range=kind==='district'?1800:kind==='area'?900:coords.length?Math.max(70,Math.max(spanX/Math.min(1,camera.aspect),spanZ)*1.5):160;camera.position.set(x+range*.4,y+range*.8,z+range*.75);controls.target.set(x,y,z);controls.update();}
 async function resolveAddress(value,centre=false){
  const find=()=>byName.get(value.toLowerCase())||(()=>{const matches=searchable.filter(r=>isPlaceVisible(r)&&value.length>=3&&r.site.name.toLowerCase().includes(value.toLowerCase()));return matches.length===1?matches[0]:null;})();let record=byName.get(value.toLowerCase());
  const code=normalize(value.match(/\b[A-Z0-9]+(?:-[A-Z0-9]+){2,9}\b/i)?.[0]||value);
  if(!record&&!/^[A-Z0-9]+(?:-[A-Z0-9]+){2,9}$/.test(code)){
   areasPromise??=loadJSON('./data/address-places.json').then(places=>{for(const place of places){const r={site:{id:'area-'+place.name,name:place.name,world:place.point,kind:'area'}};searchable.push(r);byName.set(place.name.toLowerCase(),r);const option=document.createElement('option');option.value=place.name;$('#route-places').append(option);}}).catch(e=>{areasPromise=null;throw e;});await areasPromise;record=byName.get(value.toLowerCase())||byName.get(value.split(',')[0].trim().toLowerCase())||find();
  }
  if(record&&!isPlaceVisible(record))record=null;
  if(record){const endpoint=destination(record);if(centre)endpoint.point=record.group?[record.group.position.x,record.group.position.z]:[...record.site.world];return endpoint;}
  if(!/^[A-Z0-9]+(?:-[A-Z0-9]+){2,9}$/.test(code)||code.length>80)throw Error('Address not found.');
  manifestPromise??=loadJSON('./data/plots/manifest.json').catch(e=>{manifestPromise=null;throw e;});const manifest=await manifestPromise,prefix=code.split('-')[0],shard=manifest.shards[prefix];if(!shard)throw Error('Plot not found.');
  if(!shards.has(prefix)&&shards.size>=4)shards.delete(shards.keys().next().value);if(!shards.has(prefix))shards.set(prefix,loadGzip('./data/plots/'+shard.file).catch(e=>{shards.delete(prefix);throw e;}));const matches=(await shards.get(prefix)).filter(p=>p[0]===code);if(!matches.length)throw Error('Plot not found.');if(matches.length>1)throw Error('Multiple plots match this code.');
  const p=matches[0],rings=p[1].map(r=>r.map(toWorld)),outer=rings[0].slice(0,-1),point=outer.reduce((a,p)=>[a[0]+p[0]/outer.length,a[1]+p[1]/outer.length],[0,0]);return{name:code,point,rings,village:p[2],category:p[3],area:p[4]};
 }
 function explorerView(){if(!explorerEndpoint)return;if(gis.active){gis.set([explorerEndpoint],null);gis.focus(explorerEndpoint);}else if(explorerEndpoint.record?.group&&focusPlace)focusPlace(explorerEndpoint.record);else frameEndpoint(explorerEndpoint);}
 function explorerMode(value){exploring=value;if(routeGroup)routeGroup.visible=!value;for(const i of[0,1])if(drawn[i])drawn[i].visible=!value;if(drawn[2])drawn[2].visible=value;$('#clear-route').hidden=value||!(route||lookups.some(Boolean));}
 function applyExplorer(endpoint,preview=false){$('#explorer-address').setAttribute('aria-busy','false');explorerEndpoint=endpoint;if(!preview)onExplore?.(endpoint);$('#explorer-address').value=endpoint.name;$('#explorer-status').textContent='';drawEndpoint(endpoint,2);$('#clear-route').hidden=true;const details=$('#explorer-details');details.replaceChildren();if(endpoint.rings){const p=document.createElement('p');p.textContent=[endpoint.village,endpoint.category,endpoint.area?Math.round(endpoint.area)+' m²':''].filter(Boolean).join(' · ');details.append(p);}$('#explorer-directions').hidden=false;$('#explorer-form button[type=submit]').hidden=true;explorerView();}
 async function handleMapPick(i,endpoint){
  showPanel.back?.();if(i===2){await inspectPoint(endpoint.point,true);return;}
  const id=++requestIds[i];status('Finding plot…');try{const result=endpoint.rings?endpoint:await endpointAt(endpoint.point);if(id!==requestIds[i])return;applyPicked(i,result);status('');framePicked(result);}catch{if(id===requestIds[i])status('Plot lookup unavailable. Try again.',true);}
 }
 function framePicked(endpoint){if(gis.active)gis.focus(endpoint);else frameEndpoint(endpoint);}
 function applyPicked(i,endpoint){if(i===2){explorerToken++;clearTimeout(explorerTimer);applyExplorer(endpoint);return;}clearEndpoint(i);endpoints[i].input.value=endpoint.name;resolvedValues[i]=endpoint.name;lookups[i]=endpoint;drawEndpoint(endpoint,i);renderEndpoint(endpoint,i);readiness();}
 async function endpointAt(point){const plot=await pickPlot(point);if(plot)return plot;const record=eligible.find(r=>isPlaceVisible(r)&&r.site.polygons?.some(p=>pointInGISPolygon(point,p)));return record?destination(record):{name:'Map point',point};}
 function pickInView(i){
  if(i===2){explorerToken++;clearTimeout(explorerTimer);$('#explorer-address').setAttribute('aria-busy','false');}
  if(gis.active){showPanel.map();gis.pick(i);return;}
  gis.cancelPick();stop(false);prepare();explorerMode(i===2);showPanel.map();
  pickIn3D?.(async point=>{
   showPanel.back?.();if(i===2){await inspectPoint(point);return;}
   const id=++requestIds[i];showPanel('navigation');status('Finding plot…');try{const endpoint=await endpointAt(point);if(id!==requestIds[i])return;applyPicked(i,endpoint);status('');frameEndpoint(endpoint);}catch{if(id===requestIds[i])status('Plot lookup unavailable. Try again.',true);}
  },()=>showPanel.back?.());
 }
 async function inspectPoint(point,keep2D=false){
  const id=++explorerToken;clearTimeout(explorerTimer);stop(false);explorerMode(true);showPanel('address-explorer');if(!keep2D)gis.show(false);
  explorerEndpoint=null;onExplore?.(null);remove(drawn[2]);drawn[2]=null;$('#explorer-address').value='';$('#explorer-details').replaceChildren();$('#explorer-directions').hidden=true;$('#explorer-form button[type=submit]').hidden=false;$('#explorer-status').textContent='Finding plot…';$('#explorer-address').setAttribute('aria-busy','true');
  try{
   const endpoint=await endpointAt(point);if(id!==explorerToken)return;
   applyExplorer(endpoint);if(!endpoint.rings&&!endpoint.record)$('#explorer-status').textContent='No recorded plot here.';
  }catch(e){if(id===explorerToken)$('#explorer-status').textContent='Plot lookup unavailable. Try again.';}
  finally{if(id===explorerToken)$('#explorer-address').setAttribute('aria-busy','false');}
 }
 async function lookupExplorer(quiet=false){const value=$('#explorer-address').value.trim(),id=++explorerToken;clearTimeout(explorerTimer);if(!value){remove(drawn[2]);drawn[2]=null;explorerEndpoint=null;onExplore?.(null);$('#explorer-details').replaceChildren();$('#explorer-directions').hidden=true;$('#explorer-status').textContent='';$('#explorer-form button[type=submit]').hidden=false;gis.set([],null);return;}$('#explorer-status').textContent='Searching…';try{const endpoint=await resolveAddress(value,true);if(id!==explorerToken)return;applyExplorer(endpoint);}catch(e){if(id===explorerToken)$('#explorer-status').textContent=quiet&&e.message==='Address not found.'?'':e.message||'Lookup unavailable.';}}

 function drawEndpoint(endpoint,i){
  $('#clear-route').hidden=false;
  remove(drawn[i]);const group=new T.Group(),color=i===0?0xf6c96b:0x9cdde0;root.add(group);drawn[i]=group;
  for(const ring of endpoint.rings||[]){const points=ring.map(([x,z])=>new T.Vector3(x,(city.ground(x,z)||0)+1,z)),line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,depthTest:false,depthWrite:false}));line.renderOrder=105;group.add(line);}
  if(endpoint.rings?.length){const first=endpoint.rings[0],shape=new T.Shape(first.map(p=>new T.Vector2(p[0],-p[1])));for(const ring of endpoint.rings.slice(1))shape.holes.push(new T.Path(ring.map(p=>new T.Vector2(p[0],-p[1]))));const geo=new T.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);geo.translate(0,(city.ground(...endpoint.point)||0)+.7,0);const fill=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:true,opacity:.3,depthTest:false,side:T.DoubleSide}));fill.renderOrder=104;group.add(fill);}
  const marker=new T.Mesh(new T.RingGeometry(3.5,5,32),new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false,side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.position.set(endpoint.point[0],(city.ground(...endpoint.point)||0)+2,endpoint.point[1]);marker.renderOrder=106;group.add(marker);
 }
 function destination(record){return{name:record.site.name,point:[...(record.entrance||record.site.world)],record};}
 function readiness(){
  $('#calculate-route').disabled=!lookups.every(Boolean)||pending.some(Boolean);
  const error=errors.find(Boolean);status(error||(pending.some(Boolean)?'Searching…':''),Boolean(error));$('#plot-details').hidden=!lookups.some(e=>e?.rings);
 }
 async function lookup(i,{quiet=false}={}){
  const field=endpoints[i],value=field.input.value.trim();clearTimeout(timers[i]);
  if((resolvedValues[i]===value&&lookups[i])||(pending[i]&&pendingValues[i]===value))return;
  clearEndpoint(i);const id=++requestIds[i];if(!value){readiness();return;}
  pending[i]=true;pendingValues[i]=value;field.input.setAttribute('aria-busy','true');readiness();
  try{
   const endpoint=await resolveAddress(value);
   if(id!==requestIds[i])return;
   if(endpoint.rings)field.input.value=endpoint.name;
   resolvedValues[i]=field.input.value.trim();lookups[i]=endpoint;drawEndpoint(endpoint,i);renderEndpoint(endpoint,i);
  }catch(error){if(id===requestIds[i]){errors[i]=quiet&&error.message==='Address not found.'?null:error.message||'Lookup unavailable.';if(errors[i])field.input.setAttribute('aria-invalid','true');}}
  finally{if(id===requestIds[i]){pending[i]=false;pendingValues[i]=null;field.input.setAttribute('aria-busy','false');readiness();}}
 }

 function renderEndpoint(endpoint,i){
  const field=endpoints[i];field.result.replaceChildren();const key=i?'to':'from',locate=$('#locate-'+key);locate.hidden=false;locate.onclick=()=>{if(gis.active){gis.set(lookups,route);gis.focus(endpoint);}else frameEndpoint(endpoint);};
  if(endpoint.rings){const heading=document.createElement('strong');heading.textContent=i?'Destination':'Starting point';field.result.append(heading);let twiceArea=0;for(const [j,ring]of endpoint.rings.entries()){let a=0;for(let k=1;k<ring.length;k++)a+=ring[k-1][0]*ring[k][1]-ring[k][0]*ring[k-1][1];twiceArea+=(j?-1:1)*Math.abs(a);}const area=endpoint.area||Math.abs(twiceArea)/2,small=document.createElement('small');small.textContent=[endpoint.village,endpoint.category?'Category '+endpoint.category:'',area?Math.round(area)+' m²':''].filter(Boolean).join(' · ');field.result.append(small);const bounds=endpoint.rings[0],xs=bounds.map(p=>p[0]),zs=bounds.map(p=>p[1]),span=document.createElement('small');span.textContent=Math.round(Math.max(...xs)-Math.min(...xs))+' m E–W · '+Math.round(Math.max(...zs)-Math.min(...zs))+' m N–S';field.result.append(span);}
  gis.set(lookups,route);
 }

 function directions(result){const list=$('#directions-list');list.replaceChildren();const names=['north','northeast','east','southeast','south','southwest','west','northwest'],add=text=>{const li=document.createElement('li');li.textContent=text;list.append(li);},guide=roadDirections(result.roadCentrePoints||result.points);let previous=0;
  for(const step of guide.steps){const heading=names[Math.round(step.bearing/45)%8];if(step.kind==='head')add('Head '+heading+'.');else{add('After '+km(step.atM-previous)+', '+(step.kind==='uturn'?'turn around':step.kind==='right'?'turn right':'turn left')+' towards '+heading+'.');previous=step.atM;}}
  add('Continue '+km(guide.totalM-previous)+' to the destination.');$('#route-directions').hidden=false;
 }

 async function calculate(){
  if($('#route-network').value==='open'){clearRoute();status('Verified-open road coverage is not available for this area.',true);return;}
  if(!lookups.every(Boolean))return;clearRoute();const snapshot=[...lookups],ids=[...requestIds],token=routeToken;$('#calculate-route').disabled=true;status('Routing…');
  try{routerPromise??=Promise.all([loadGzip('./data/navigation-graph.json.gz'),typeof carriageways==='function'?carriageways():carriageways,loadGzip('./data/drive-time-context.json.gz')]).then(([data,surfaces,context])=>{const result=makeRouter(data,{roads:surfaces?surfaces.map(p=>({polygons:[p]})):mapData.roads});result.estimateDriveTime=createDriveTimeEstimator(context).estimate;return result;}).catch(e=>{routerPromise=null;throw e;});const router=await routerPromise;if(token!==routeToken||ids.some((id,i)=>id!==requestIds[i]))return;route=router.route(...snapshot);route.driveTime=router.estimateDriveTime(route);if(getTransport?.())route=getTransport().alignRoute(route,router.canDrive);if(route.distanceM<1)throw Error('These locations use the same road access. Choose another destination.');drawRoute(route);gis.set(lookups,route);directions(route);$('#road-distance').textContent=formatTrip(route.distanceM,route.driveTime);$('#road-distance').title=DRIVE_TIME_HINT;$('#road-route-names').textContent=route.startName+' → '+route.endName;$('#road-access').textContent='Access: '+Math.round(route.startAccess)+' m at start · '+Math.round(route.endAccess)+' m at destination';$('#route-result').hidden=false;$('#calculate-route').hidden=true;status('');$('#navigation').scrollTop=0;
   if(gis.active)gis.fit();else overview();$('#route-extra').scrollTop=0;}
  catch(error){if(token===routeToken){route=null;status(error.message||'The road route could not load. Try again.',true);}}
  finally{if(token===routeToken)$('#calculate-route').disabled=!lookups.every(Boolean)||pending.some(Boolean);}
 }
 function drawRoute(result){
  routeGroup=new T.Group();root.add(routeGroup);const vertices=[];
  for(let i=1;i<result.points.length;i++){const a=result.points[i-1],b=result.points[i],steps=Math.max(1,Math.ceil(distance(a,b)/14));for(let k=0;k<steps;k++){const t=k/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;vertices.push(new T.Vector3(x,(city.ground(x,z)||0)+1.1,z));}}
  const last=result.points.at(-1);vertices.push(new T.Vector3(last[0],(city.ground(...last)||0)+1.1,last[1]));
  if(vertices.length>1){
   const positions=[],others=[],sides=[];for(let i=1;i<vertices.length;i++){const a=vertices[i-1],b=vertices[i];for(const [p,q,side]of [[a,b,1],[a,b,-1],[b,a,-1],[a,b,-1],[b,a,1],[b,a,-1]]){positions.push(...p.toArray());others.push(...q.toArray());sides.push(side);}}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('other',new T.Float32BufferAttribute(others,3));geo.setAttribute('side',new T.Float32BufferAttribute(sides,1));
   for(const [width,color,order]of [[12,0x123d58,100],[7,0x54e4ff,101]]){const mat=new T.ShaderMaterial({uniforms:{viewport:{value:new T.Vector2(innerWidth,innerHeight)},width:{value:width},color:{value:new T.Color(color)}},vertexShader:'attribute vec3 other;attribute float side;uniform vec2 viewport;uniform float width;void main(){vec4 va=modelViewMatrix*vec4(position,1.);vec4 vb=modelViewMatrix*vec4(other,1.);if(va.z>-.5&&vb.z>-.5){gl_Position=vec4(2.,2.,2.,1.);return;}if(va.z>-.5)va=mix(va,vb,(-.5-va.z)/(vb.z-va.z));if(vb.z>-.5)vb=mix(vb,va,(-.5-vb.z)/(va.z-vb.z));vec4 a=projectionMatrix*va;vec4 b=projectionMatrix*vb;vec2 d=(b.xy/b.w-a.xy/a.w)*viewport;vec2 n=vec2(-d.y,d.x)/max(length(d),.0001);a.xy+=n*side*width/viewport*a.w;gl_Position=a;}',fragmentShader:'uniform vec3 color;void main(){gl_FragColor=vec4(color,1.);}',transparent:true,depthTest:false,depthWrite:false});const mesh=new T.Mesh(geo.clone(),mat);mesh.frustumCulled=false;mesh.renderOrder=order;mesh.userData.routeWidth=width;mesh.onBeforeRender=()=>mat.uniforms.viewport.value.set(innerWidth,innerHeight);routeGroup.add(mesh);}geo.dispose();
  }
  for(const[p,color]of [[result.points[0],0xf6c96b],[result.points.at(-1),0x9cdde0]]){const m=new T.Mesh(new T.CylinderGeometry(5,5,.6,24),new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false}));m.position.set(p[0],(city.ground(...p)||0)+1.6,p[1]);m.renderOrder=102;m.userData.routeEndpoint=true;routeGroup.add(m);}
 }
 function routeStyle(car=false){if(routeGroup)for(const mesh of routeGroup.children)if(mesh.material?.uniforms?.width){mesh.material.depthTest=car;mesh.material.uniforms.width.value=car?(mesh.userData.routeWidth===12?5:3):mesh.userData.routeWidth;}}
 function frameInMap(points,panel,ground,minDistance){
  const view=fitPlotView(points,{width:innerWidth,height:innerHeight,fov:camera.fov,panel:panel.getBoundingClientRect(),ground,minDistance});
  controls.target.set(...view.target);camera.position.set(...view.position);
  controls.maxDistance=Math.max(14000,view.distance*1.2);camera.far=view.far;
  camera.updateProjectionMatrix();controls.update();
 }
 function overview(){routeStyle(false);if(!route)return;stop(false);prepare();
  const panel=$('#navigation');
  if(!panel.hidden&&document.body.dataset.design==='civic'&&innerWidth<=1100){
   const points=[...route.points,...lookups.filter(Boolean).map(p=>p.point)];
   frameInMap(points,panel,city.ground(...route.points[0])||0);return;
  }
  const view=fitRouteOverview(route.points,camera.aspect,camera.fov),[x,z]=view.target,y=city.ground(x,z)||0;controls.target.set(x,y,z);camera.position.set(view.position[0],view.position[1]+y,view.position[2]);controls.maxDistance=Math.max(14000,view.distance*1.2);camera.far=view.far;camera.updateProjectionMatrix();controls.update();}

 function start(kind){if(!route||route.points.length<2)return;stop(false);showPanel.map();gis.show(false);prepare();saved={position:camera.position.clone(),target:controls.target.clone()};journey=makeJourney(route.points);journeyMode=kind;$('#journey-speed').value=kind==='car'?'8':'2';routeStyle(kind==='car');travel=0;playing=true;controls.enabled=false;$('#journey-controls').hidden=false;$('#journey-type').textContent=kind==='car'?'Drive':'Fly';$('#journey-pause').textContent='Pause';$('#journey-progress').value=0;document.body.classList.add('route-journey');routeCar.visible=kind==='car';for(const o of routeGroup.children)if(o.userData.routeEndpoint)o.visible=kind!=='car';update(0,true);}
 function update(dt,instant=false){
  if(!journey)return false;if(playing)travel=Math.min(journey.total,travel+dt*(journeyMode==='car'?22:Math.max(65,journey.total/28))*Number($('#journey-speed').value));
  const p=journey.sample(travel),ahead=journey.sample(Math.min(journey.total,travel+(journeyMode==='car'?18:70))),behind=journey.sample(Math.max(0,travel-12));let dx=ahead[0]-p[0],dz=ahead[1]-p[1];if(Math.hypot(dx,dz)<.01){dx=p[0]-behind[0];dz=p[1]-behind[1];}const length=Math.hypot(dx,dz)||1;dx/=length;dz/=length;const y=city.ground(...p)||0,car=journeyMode==='car',target=new T.Vector3(p[0]+dx*(car?15:45),y+(car?1.4:0),p[1]+dz*(car?15:45)),position=new T.Vector3(p[0]-dx*(car?15:160),y+(car?6:230),p[1]-dz*(car?15:160));
  camera.position.lerp(position,instant?1:1-Math.exp(-dt*(car?8:4)));controls.target.lerp(target,instant?1:1-Math.exp(-dt*6));camera.lookAt(controls.target);routeCar.position.set(p[0],y+.4,p[1]);routeCar.rotation.y=Math.atan2(dx,dz);$('#journey-progress').value=journey.total?travel/journey.total*100:100;$('#journey-distance').textContent=km(route.distanceM*(journey.total?travel/journey.total:1))+' / '+km(route.distanceM);
  if(travel>=journey.total&&playing){playing=false;$('#journey-pause').textContent='Replay';}return true;
 }
 endpoints.forEach((e,i)=>{
  e.result.setAttribute('aria-live','polite');let composing=false;
  const schedule=()=>{clearEndpoint(i);readiness();if(e.input.value.trim()&&!composing)timers[i]=setTimeout(()=>lookup(i,{quiet:true}),350);};
  e.input.oninput=schedule;e.input.onchange=()=>{if(!composing)lookup(i,{quiet:true});};e.input.onblur=()=>{if(!composing)lookup(i);};
  e.input.oncompositionstart=()=>{composing=true;clearEndpoint(i);readiness();};e.input.oncompositionend=()=>{composing=false;schedule();};
  e.input.onkeydown=event=>{if(event.key==='Enter'&&!composing){event.preventDefault();lookup(i);}};
 });
 $('#clear-route').onclick=reset;$('#reset-addresses').onclick=reset;$('#home').addEventListener('click',reset);$('#calculate-route').onclick=calculate;$('#close-navigation').onclick=()=>{gis.show(false);showPanel();};$('#address-2d').onclick=()=>{stop();gis.set(lookups,route);gis.show();};$('#address-3d').onclick=()=>{gis.cancelPick();gis.show(false);if(route)overview();else if(lookups.some(Boolean))frameEndpoint(lookups.find(Boolean));};$('#pick-from').onclick=()=>pickInView(0);$('#pick-to').onclick=()=>pickInView(1);$('#open-navigation').onclick=()=>{explorerMode(false);if(gis.active)gis.set(lookups,route);stop();const opening=$('#navigation').hidden;if(!opening)gis.show(false);showPanel(opening?'navigation':null);if(opening)$('#navigation').scrollTop=0;};$('#route-overview').onclick=()=>{showPanel.map();if(gis.active)gis.fit();else overview();};$('#route-aerial').onclick=()=>start('aerial');$('#route-car').onclick=()=>start('car');$('#journey-stop').onclick=endJourney;$('#journey-pause').onclick=()=>{if(travel>=journey.total)travel=0;playing=!playing;$('#journey-pause').textContent=playing?'Pause':'Resume';};$('#journey-progress').oninput=e=>{if(journey){travel=journey.total*Number(e.target.value)/100;update(0,true);}};
 $('#open-address-explorer').onclick=()=>{stop(false);const opening=$('#address-explorer').hidden;gis.show(false);explorerMode(opening);showPanel(opening?'address-explorer':null);if(opening&&explorerEndpoint)explorerView();};
 $('#close-explorer').onclick=()=>{explorerToken++;clearTimeout(explorerTimer);$('#explorer-address').setAttribute('aria-busy','false');gis.show(false);showPanel();};$('#explorer-2d').onclick=()=>{gis.set(explorerEndpoint?[explorerEndpoint]:[],null);gis.show();if(explorerEndpoint)gis.focus(explorerEndpoint);};$('#explorer-3d').onclick=()=>{gis.cancelPick();gis.show(false);explorerView();};$('#explorer-pick').onclick=()=>pickInView(2);$('#explorer-form').onsubmit=e=>{e.preventDefault();lookupExplorer();};$('#explorer-address').oninput=()=>{onExplore?.(null);$('#explorer-address').setAttribute('aria-busy','false');explorerEndpoint=null;if(gis.active)gis.set([],null);remove(drawn[2]);drawn[2]=null;$('#explorer-details').replaceChildren();$('#explorer-directions').hidden=true;$('#explorer-form button[type=submit]').hidden=false;clearTimeout(explorerTimer);explorerToken++;explorerTimer=setTimeout(()=>lookupExplorer(true),350);};
 $('#explorer-directions').onclick=()=>{if(!explorerEndpoint)return;showPanel('navigation');gis.show(false);explorerMode(false);const origin=explorerEndpoint.record?.group?destination(explorerEndpoint.record):explorerEndpoint;clearEndpoint(0);lookups[0]=origin;endpoints[0].input.value=origin.name;resolvedValues[0]=origin.name;drawEndpoint(origin,0);renderEndpoint(origin,0);readiness();showPanel('navigation');};
 $('#swap-route').onclick=()=>{stop();const values=endpoints.map(e=>e.input.value);endpoints[0].input.value=values[1];endpoints[1].input.value=values[0];for(let i=0;i<2;i++)clearEndpoint(i);Promise.all([lookup(0),lookup(1)]);};
 for(const selector of ['button[data-mode]','#home','#open-projects','#open-guide'])for(const button of document.querySelectorAll(selector))button.addEventListener('click',()=>{stop();gis.show(false);});
 let toolsRoot=null,toolsOverlay={};
 function setToolsOverlay(value={}){toolsOverlay=value;
  if(toolsRoot){remove(toolsRoot);toolsRoot=null;}gis.setToolsOverlay(value);
  const plots=value.plots||[],roads=value.roads||[],points=[];
  if(plots.length||roads.length){toolsRoot=new T.Group();root.add(toolsRoot);const line=(coords,color)=>{if(coords.length<2)return;const positions=coords.map(([x,z])=>{points.push([x,z]);return new T.Vector3(x,(city.ground(x,z)||0)+2,z);});const mesh=new T.Line(new T.BufferGeometry().setFromPoints(positions),new T.LineBasicMaterial({color,depthTest:false,depthWrite:false}));mesh.renderOrder=109;toolsRoot.add(mesh);};for(const p of plots){for(const ring of p.rings||[])line(ring,0x54e4ff);if(value.frontages)for(const f of p.frontages||[])line(f.edge,0xffc96b);}for(const r of roads)for(const coords of r.lines)line(coords,r.status==='partly-open'?0xffcc66:0x54e4ff);}
  if(value.focus&&points.length){if(gis.active)gis.fit(points);else{prepare();const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,panel=document.querySelector('.panel:not([hidden])')?.getBoundingClientRect(),view=fitPlotView(points,{width:innerWidth,height:innerHeight,fov:camera.fov,panel,ground:city.ground(x,z)||0});camera.position.set(...view.position);controls.target.set(...view.target);camera.far=view.far;controls.maxDistance=Math.max(14000,view.distance*1.2);camera.updateProjectionMatrix();controls.update();}}
 }
 function openExplorer(value){stop(false);gis.show(false);explorerMode(true);showPanel('address-explorer');if(typeof value==='string'){$('#explorer-address').value=value;lookupExplorer();}else applyExplorer(value);}
 function routeBetween(from,record){gis.show(false);explorerMode(false);applyPicked(0,from);applyPicked(1,destination(record));showPanel('navigation');calculate();}
 $('#route-network').onchange=()=>{clearRoute();readiness();if($('#route-network').value==='open')status('Verified-open road coverage is not available for this area.',true);};
 function endJourney(){stop();if(!showPanel.back?.())showPanel('navigation');refitSelection();}
 // Keep both endpoints in the exposed map when a phone rotates or returns from playback.
 let refitFrame=0;
 function refitSelection(){
  if(document.body.dataset.design!=='civic'||innerWidth>1100)return;
  cancelAnimationFrame(refitFrame);
  refitFrame=requestAnimationFrame(()=>{
   if(journey||document.body.classList.contains('keyboard-open'))return;
   if(explorerEndpoint?.rings&&!$('#address-explorer').hidden){explorerView();return;}
   if(!route||$('#navigation').hidden)return;
   if(gis.active)gis.fit();else overview();
  });
 }
 addEventListener('resize',refitSelection);

 function syncPanel(id){
  if(id)stop(false);
  if(id&&id!=='navigation'&&id!=='address-explorer')gis.show(false);
  if(id==='navigation'){explorerMode(false);gis.set(lookups,route);}
  if(id==='address-explorer'){explorerMode(true);gis.set(explorerEndpoint?[explorerEndpoint]:[],null);}
  if(id&&id!=='address-explorer'){explorerToken++;clearTimeout(explorerTimer);$('#explorer-address').setAttribute('aria-busy','false');if($('#explorer-status').textContent==='Searching…'||$('#explorer-status').textContent==='Finding plot…')$('#explorer-status').textContent='';}
 }
 function restorePanel(id,map2D,mapView){syncPanel(id);gis.cancelPick();if(map2D&&['navigation','address-explorer','plot-workspace'].includes(id))gis.restore(mapView);else gis.show(false);if(id==='address-explorer'&&!explorerEndpoint&&$('#explorer-address').value.trim())lookupExplorer();}
 // Keep the real route meshes and form values offscreen during the example.
 function beginTour(){
  const previous={route,routeGroup,drawn,lookups,explorerEndpoint,exploring,toolsOverlay};
  const values=[...resolvedValues],issues=[...errors],retry=pending.map((p,i)=>p||!!timers[i]&&!lookups[i]&&!errors[i]);
  const fields=[...document.querySelectorAll('#navigation input,#explorer-address,#journey-speed,#journey-progress')].map(el=>[el,el.value]);
  const buttons=[...document.querySelectorAll('#navigation button,#address-explorer button,#clear-route,#navigation details,#route-result')].map(el=>[el,el.hidden,el.disabled,el.open,el.onclick]);
  const text=['#route-status','#road-access','#road-distance','#road-route-names','#directions-list','#route-from-result','#route-to-result','#explorer-details','#explorer-status'].map(id=>[$(id),[...$(id).childNodes]]);
  const scroll=$('#route-extra').scrollTop;
  const originalStatus=$('#route-status').className,routePending=$('#route-status').textContent==='Routing…';
  for(const mesh of [...drawn,routeGroup])if(mesh)root.remove(mesh);
  lookups=[null,null];drawn=[null,null];routeGroup=route=null;explorerEndpoint=null;
  explorerToken++;clearTimeout(explorerTimer);cancelAnimationFrame(refitFrame);
  for(let i=0;i<2;i++)clearEndpoint(i);
  setToolsOverlay({});explorerMode(false);
  function clear(){
   routeToken++;stop(false);gis.show(false);setToolsOverlay({});explorerMode(false);
   for(const mesh of drawn)if(mesh)mesh.visible=false;
   if(routeGroup)routeGroup.visible=false;
   $('#clear-route').hidden=true;
  }
  return {
   clear,
   address(point){
    showPanel('address-explorer');explorerMode(true);applyExplorer(point,true);
   },
   async directions(point,record,preview){
    showPanel('navigation');explorerMode(false);
    applyPicked(0,point);applyPicked(1,destination(record));
    if(!preview)await calculate();
    return !!route;
   },
   close(){
    clear();cancelAnimationFrame(refitFrame);
    for(const mesh of [...drawn,routeGroup])remove(mesh);
    ({route,routeGroup,drawn,lookups,explorerEndpoint,exploring}=previous);
    for(const mesh of [...drawn,routeGroup])if(mesh)root.add(mesh);
    for(const [el,value] of fields)el.value=value;
    for(const [el,hidden,disabled,open,handler] of buttons){
     el.hidden=hidden;el.disabled=disabled;if(open!==undefined)el.open=open;el.onclick=handler;
    }
    for(const [el,nodes] of text)el.replaceChildren(...nodes);
    $('#route-extra').scrollTop=scroll;$('#route-status').className=originalStatus;
    if(routePending)calculate();
    for(let i=0;i<2;i++){resolvedValues[i]=values[i];errors[i]=issues[i];if(retry[i])lookup(i,{quiet:true});}
    setToolsOverlay({...previous.toolsOverlay,focus:false});
    gis.set(exploring?[explorerEndpoint].filter(Boolean):lookups,exploring?null:route);
   }
  };
 }
 return{beginTour,setZones:value=>gis.setZones(value),update,inspectPoint,openExplorer,routeBetween,setToolsOverlay,syncPanel,restorePanel,endJourney,hideMap(){gis.show(false);},get toolsOverlay(){return toolsOverlay;},refreshPlaces(){$('#route-places').replaceChildren();for(const r of searchable.filter(isPlaceVisible)){const option=document.createElement('option');option.value=r.site.name;$('#route-places').append(option);}},get mapActive(){return gis.active;},get mapView(){return gis.view;},get active(){return !!journey;},stop,openTo(record){if(!eligible.includes(record))return;explorerMode(false);gis.show(false);stop();endpoints[1].input.value=record.site.name;lookup(1);showPanel('navigation');},dispose(){removeEventListener('resize',refitSelection);cancelAnimationFrame(refitFrame);stop();remove(root);}};
 function makeCar(){const car=new T.Group(),paint=new T.MeshStandardMaterial({color:0xe8bb58,roughness:.35,metalness:.25}),glass=new T.MeshStandardMaterial({color:0x203b47,roughness:.2}),rubber=new T.MeshStandardMaterial({color:0x181d21});function box(w,h,d,x,y,z,mat){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.renderOrder=110;car.add(mesh);}box(1.85,.55,4.3,0,.65,0,paint);box(1.65,.65,2.3,0,1.22,-.18,glass);box(1.7,.12,2.35,0,1.58,-.18,paint);for(const x of[-.93,.93])for(const z of[-1.35,1.35]){const wheel=new T.Mesh(new T.CylinderGeometry(.34,.34,.2,12),rubber);wheel.renderOrder=110;wheel.rotation.z=Math.PI/2;wheel.position.set(x,.35,z);car.add(wheel);}return car;}
}
