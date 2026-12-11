import {installAddressMap} from './address-map.js?v=e93f73a592';
import * as T from 'three';
import {makeRouter,toWorld,makeJourney,distance,roadDirections} from './route-core.js?v=ce81ad13c5';

export function installNavigation({scene,camera,controls,city,groups,showPanel,prepare,loadJSON,loadGzip,mapData,carriageways=null}){
 const $=s=>document.querySelector(s),root=new T.Group();root.name='Plot lookup and GIS road navigation';scene.add(root);
 const eligible=groups.filter(r=>!r.unlocated&&r.site.kind!=='district-amenity'),byName=new Map(eligible.map(r=>[r.site.name.toLowerCase(),r]));
 for(const r of eligible){const option=document.createElement('option');option.value=r.site.name;$('#route-places').append(option);}
 let routerPromise=null,manifestPromise=null,route=null,journey=null,playing=false,travel=0,journeyMode='aerial',saved=null,routeGroup=null,lookups=[null,null],requestIds=[0,0],drawn=[null,null];const shards=new Map(),labels=[];
 const gis=installAddressMap({data:mapData,loadJSON,loadGzip,places:eligible.map(r=>destination(r)),onPick(i,endpoint){clearEndpoint(i);endpoints[i].input.value=endpoint.name;resolvedValues[i]=endpoint.name;lookups[i]=endpoint;drawEndpoint(endpoint,i);renderEndpoint(endpoint,i);readiness();},on3D(){showPanel('navigation');if(route)overview();else if(lookups.some(Boolean))frameEndpoint(lookups.find(Boolean));}});
 const routeCar=makeCar();routeCar.visible=false;root.add(routeCar);
 const endpoints=[{input:$('#route-from'),result:$('#route-from-result')},{input:$('#route-to'),result:$('#route-to-result')}],timers=[null,null],pending=[false,false],pendingValues=[null,null],resolvedValues=[null,null];
 const normalize=value=>value.trim().replace(/[\u2010-\u2015\u2212]/g,'-').replace(/\s*-\s*/g,'-').toUpperCase();
 const km=value=>value>=1000?(value/1000).toFixed(2)+' km':Math.round(value)+' m';
 function status(message,error=false){$('#route-status').textContent=message;$('#route-status').classList.toggle('route-error',error);}
 function remove(group){if(!group)return;root.remove(group);group.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});}
 function stop(restore=true){if(!journey)return;playing=false;journey=null;routeStyle(false);routeCar.visible=false;if(routeGroup)for(const o of routeGroup.children)if(o.userData.routeEndpoint)o.visible=true;$('#journey-controls').hidden=true;document.body.classList.remove('route-journey');controls.enabled=true;if(restore&&saved){camera.position.copy(saved.position);controls.target.copy(saved.target);controls.update();}saved=null;}
 function clearRoute(){stop();remove(routeGroup);routeGroup=null;route=null;$('#route-result').hidden=true;$('#route-directions').hidden=true;gis.set(lookups,null);}
 function clearEndpoint(i){clearTimeout(timers[i]);pending[i]=false;pendingValues[i]=resolvedValues[i]=null;endpoints[i].input.setAttribute('aria-busy','false');requestIds[i]++;lookups[i]=null;endpoints[i].result.replaceChildren();remove(drawn[i]);drawn[i]=null;clearRoute();$('#calculate-route').disabled=true;}
 function reset(){stop(false);for(let i=0;i<2;i++){endpoints[i].input.value='';clearEndpoint(i);}gis.cancelPick();gis.set(lookups,null);$('#directions-list').replaceChildren();$('#road-distance').textContent='';$('#road-route-names').textContent='';$('#road-access').textContent='';$('#clear-route').hidden=true;readiness();}
 function frameEndpoint(endpoint){prepare();const[x,z]=endpoint.point,y=city.ground(x,z)||0;camera.position.set(x+100,y+130,z+150);controls.target.set(x,y,z);controls.update();}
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
  status(pending.some(Boolean)?'Finding locations…':lookups.every(Boolean)?'Ready to find a road route.':lookups.some(Boolean)?'Choose the other end of your journey.':'');
 }
 async function lookup(i,{quiet=false}={}){
  const field=endpoints[i],value=field.input.value.trim();clearTimeout(timers[i]);
  if((resolvedValues[i]===value&&lookups[i])||(pending[i]&&pendingValues[i]===value))return;
  clearEndpoint(i);const id=++requestIds[i],matches=eligible.filter(r=>value.length>=3&&r.site.name.toLowerCase().includes(value.toLowerCase())),record=byName.get(value.toLowerCase())||(matches.length===1?matches[0]:null);
  if(!value){readiness();return;}
  const code=normalize(value);
  if(!record&&(!/^[A-Z0-9]+(?:-[A-Z0-9]+){2,9}$/.test(code)||code.length>80)){
   if(!quiet)field.result.textContent='Enter the full plot code, or choose a place from the suggestions.';
   readiness();return;
  }
  pending[i]=true;pendingValues[i]=value;field.input.setAttribute('aria-busy','true');field.result.textContent='Looking up…';readiness();
  try{
   let endpoint;if(record)endpoint=destination(record);else{
    manifestPromise??=loadJSON('./data/plots/manifest.json').catch(error=>{manifestPromise=null;throw error;});const manifest=await manifestPromise,prefix=code.split('-')[0],shard=manifest.shards[prefix];if(!shard)throw Error('That plot code was not found. Check the code and try again.');
    if(!shards.has(prefix)&&shards.size>=4)shards.delete(shards.keys().next().value);if(!shards.has(prefix))shards.set(prefix,loadGzip('./data/plots/'+shard.file).catch(error=>{shards.delete(prefix);throw error;}));
    const matches=(await shards.get(prefix)).filter(p=>p[0]===code);if(!matches.length)throw Error('That plot code was not found. Check the code and try again.');if(matches.length>1)throw Error('This code matches more than one boundary. Use its full unique APCRDA plot code.');
    const p=matches[0],rings=p[1].map(r=>r.map(toWorld)),outer=rings[0].slice(0,-1),point=outer.reduce((a,p)=>[a[0]+p[0]/outer.length,a[1]+p[1]/outer.length],[0,0]);endpoint={name:code,point,rings,village:p[2],category:p[3],area:p[4]};
   }
   if(id!==requestIds[i])return;
   if(endpoint.rings)field.input.value=endpoint.name;
   resolvedValues[i]=field.input.value.trim();lookups[i]=endpoint;drawEndpoint(endpoint,i);renderEndpoint(endpoint,i);
  }catch(error){if(id===requestIds[i])field.result.textContent=quiet?'Enter a full plot code or choose a place.':error.message||'Plot data could not load. Try again.';}
  finally{if(id===requestIds[i]){pending[i]=false;pendingValues[i]=null;field.input.setAttribute('aria-busy','false');readiness();}}
 }

 function renderEndpoint(endpoint,i){
  const field=endpoints[i];field.result.replaceChildren();const strong=document.createElement('strong');strong.textContent=endpoint.name;field.result.append(strong);
  if(endpoint.rings){let twiceArea=0;for(const [j,ring]of endpoint.rings.entries()){let a=0;for(let k=1;k<ring.length;k++)a+=ring[k-1][0]*ring[k][1]-ring[k][0]*ring[k-1][1];twiceArea+=(j?-1:1)*Math.abs(a);}const area=endpoint.area||Math.abs(twiceArea)/2;const small=document.createElement('small');small.textContent=[endpoint.village,endpoint.category?'Category '+endpoint.category:'',area?Math.round(area)+' m²':''].filter(Boolean).join(' · ');field.result.append(small);const bounds=endpoint.rings[0],xs=bounds.map(p=>p[0]),zs=bounds.map(p=>p[1]),span=document.createElement('small');span.textContent='E–W span '+Math.round(Math.max(...xs)-Math.min(...xs))+' m · N–S span '+Math.round(Math.max(...zs)-Math.min(...zs))+' m';field.result.append(span);}
  const view=document.createElement('button');view.type='button';view.textContent='Explore in 2D';view.onclick=()=>{gis.set(lookups,route);gis.show();requestAnimationFrame(()=>gis.focus(endpoint));};field.result.append(view);const three=document.createElement('button');three.textContent='View in 3D';three.onclick=()=>{gis.show(false);frameEndpoint(endpoint);showPanel();};field.result.append(three);gis.set(lookups,route);
 }
 function directions(result){const list=$('#directions-list');list.replaceChildren();const names=['north','northeast','east','southeast','south','southwest','west','northwest'],add=text=>{const li=document.createElement('li');li.textContent=text;list.append(li);},guide=roadDirections(result.points);add('Join the mapped road '+Math.round(result.startAccess)+' m from '+result.startName+'.');let previous=0;
  for(const step of guide.steps){const heading=names[Math.round(step.bearing/45)%8];if(step.kind==='head')add('Head '+heading+'.');else{add('After '+km(step.atM-previous)+', '+(step.kind==='uturn'?'turn around':step.kind==='right'?'turn right':'turn left')+' towards '+heading+'.');previous=step.atM;}}
  add('Continue '+km(guide.totalM-previous)+' to the destination road access.');add(result.endName+' is '+Math.round(result.endAccess)+' m from the road.');$('#route-directions').hidden=false;
 }

 async function calculate(){
  if(!lookups.every(Boolean))return;clearRoute();const snapshot=[...lookups],ids=[...requestIds];$('#calculate-route').disabled=true;status('Finding the road route…');
  try{routerPromise??=loadGzip('./data/navigation-graph.json.gz').then(data=>makeRouter(data,{roads:carriageways?carriageways.map(p=>({polygons:[p]})):mapData.roads})).catch(e=>{routerPromise=null;throw e;});const router=await routerPromise;if(ids.some((id,i)=>id!==requestIds[i]))return;route=router.route(...snapshot);if(route.distanceM<1)throw Error('These locations use the same road access. Choose another destination.');drawRoute(route);gis.set(lookups,route);directions(route);$('#road-distance').textContent=km(route.distanceM);$('#road-route-names').textContent=route.startName+' → '+route.endName;$('#road-access').textContent='Road access: '+Math.round(route.startAccess)+' m from origin · '+Math.round(route.endAccess)+' m from destination';$('#route-result').hidden=false;status('APCRDA GIS road network');if(gis.active)gis.fit();else overview();$('#route-result').scrollIntoView({block:'nearest'});}
  catch(error){status(error.message||'The road route could not load. Try again.',true);}
  finally{$('#calculate-route').disabled=!lookups.every(Boolean);}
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
  for(const[p,color]of [[result.startRoad,0xf6c96b],[result.endRoad,0x9cdde0]]){const m=new T.Mesh(new T.CylinderGeometry(5,5,.6,24),new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false}));m.position.set(p[0],(city.ground(...p)||0)+1.6,p[1]);m.renderOrder=102;m.userData.routeEndpoint=true;routeGroup.add(m);}
 }
 function routeStyle(car=false){if(routeGroup)for(const mesh of routeGroup.children)if(mesh.material?.uniforms?.width){mesh.material.depthTest=car;mesh.material.uniforms.width.value=car?(mesh.userData.routeWidth===12?5:3):mesh.userData.routeWidth;}}
 function overview(){routeStyle(false);if(!route)return;stop(false);prepare();const xs=route.points.map(p=>p[0]),zs=route.points.map(p=>p[1]),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,size=Math.max(350,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs)),y=city.ground(x,z)||0;controls.target.set(x,y,z);const aspect=Math.min(1,camera.aspect),range=size/(aspect*.7);camera.position.set(x+range*.12,y+range*.75,z+range*.55);controls.update();}
 function start(kind){gis.show(false);if(!route||route.points.length<2)return;stop(false);prepare();showPanel();saved={position:camera.position.clone(),target:controls.target.clone()};journey=makeJourney(route.points);journeyMode=kind;routeStyle(kind==='car');travel=0;playing=true;controls.enabled=false;$('#journey-controls').hidden=false;$('#journey-type').textContent=kind==='car'?'Car follow':'Aerial journey';$('#journey-pause').textContent='Pause';$('#journey-progress').value=0;document.body.classList.add('route-journey');routeCar.visible=kind==='car';for(const o of routeGroup.children)if(o.userData.routeEndpoint)o.visible=kind!=='car';update(0,true);}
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
 $('#clear-route').onclick=reset;$('#reset-addresses').onclick=reset;$('#home').addEventListener('click',reset);$('#calculate-route').onclick=calculate;$('#close-navigation').onclick=()=>{gis.show(false);showPanel();};$('#address-2d').onclick=()=>{stop();gis.set(lookups,route);gis.show();};$('#address-3d').onclick=()=>{gis.show(false);if(route)overview();};$('#pick-from').onclick=()=>gis.pick(0);$('#pick-to').onclick=()=>gis.pick(1);$('#open-navigation').onclick=()=>{stop();const opening=$('#navigation').hidden;if(!opening)gis.show(false);showPanel(opening?'navigation':null);if(opening)$('#navigation').scrollTop=0;};$('#route-overview').onclick=()=>{if(gis.active)gis.fit();else{overview();showPanel();}};$('#route-aerial').onclick=()=>start('aerial');$('#route-car').onclick=()=>start('car');$('#journey-stop').onclick=()=>{stop();showPanel('navigation');};$('#journey-pause').onclick=()=>{if(travel>=journey.total)travel=0;playing=!playing;$('#journey-pause').textContent=playing?'Pause':'Resume';};$('#journey-progress').oninput=e=>{if(journey){travel=journey.total*Number(e.target.value)/100;update(0,true);}};
 $('#swap-route').onclick=()=>{stop();const values=endpoints.map(e=>e.input.value);endpoints[0].input.value=values[1];endpoints[1].input.value=values[0];for(let i=0;i<2;i++)clearEndpoint(i);Promise.all([lookup(0),lookup(1)]);};
 addEventListener('keydown',e=>{if(e.key==='Escape')stop();});for(const selector of ['button[data-mode]','#home','#open-projects','#open-guide','#start-tour'])for(const button of document.querySelectorAll(selector))button.addEventListener('click',()=>{stop();gis.show(false);});
 return{update,get mapActive(){return gis.active;},get active(){return !!journey;},stop,openTo(record){if(!eligible.includes(record))return;stop();endpoints[1].input.value=record.site.name;lookup(1);showPanel('navigation');},dispose(){stop();remove(root);}};
 function makeCar(){const car=new T.Group(),paint=new T.MeshStandardMaterial({color:0xe8bb58,roughness:.35,metalness:.25}),glass=new T.MeshStandardMaterial({color:0x203b47,roughness:.2}),rubber=new T.MeshStandardMaterial({color:0x181d21});function box(w,h,d,x,y,z,mat){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.renderOrder=110;car.add(mesh);}box(1.85,.55,4.3,0,.65,0,paint);box(1.65,.65,2.3,0,1.22,-.18,glass);box(1.7,.12,2.35,0,1.58,-.18,paint);for(const x of[-.93,.93])for(const z of[-1.35,1.35]){const wheel=new T.Mesh(new T.CylinderGeometry(.34,.34,.2,12),rubber);wheel.renderOrder=110;wheel.rotation.z=Math.PI/2;wheel.position.set(x,.35,z);car.add(wheel);}return car;}
}
