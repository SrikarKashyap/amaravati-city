import {unpackTerrain} from './realistic/packed-terrain.js?v=2825cf706a';
import {getRenderProfile} from './realistic/profile.js?v=e1536e9f2a';
import {placeType,placeDescription,statusLabel,placeName,imageCredit} from './place-copy.js?v=a5f05cd821';

import * as T from 'three';

import {OrbitControls} from 'three/addons/OrbitControls.js';

import {CityStream} from './stream.js';

import {setupCityBuildings} from './city-buildings.js?v=bd65c11731';

import {contextMaterials} from './context.js';

import {createRoadMaterials} from './road-materials.js';

import {buildConstruction} from './construction.js?v=graphic-10';

import {chunkTerrain} from './terrain-chunks.js';

import {buildGraphicActivity} from './graphic-activity.js';

import {contains,sourceDate,safeUrl} from './geo.js';

const profile=getRenderProfile({userAgent:navigator.userAgent,mobileHint:navigator.userAgentData?.mobile||false,viewportWidth:innerWidth,viewportHeight:innerHeight,touchPoints:navigator.maxTouchPoints,coarsePointer:matchMedia('(pointer: coarse)').matches,deviceMemory:navigator.deviceMemory,forceMobile:new URLSearchParams(location.search).get('quality')==='mobile'});
const $=s=>document.querySelector(s),status=$('#load-status');

async function unzip(url,json=true){const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status);let b=new Uint8Array(await r.arrayBuffer());if(b[0]===31&&b[1]===139)b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());return json?JSON.parse(new TextDecoder().decode(b)):b}

try{await main()}catch(e){status.textContent='The map could not load. Reload to try again.';status.dataset.error=String(e);console.error(e)}

async function main(){

 status.textContent='Opening the capital map…';

 const [data,manifest,meta,terrainBytes]=await Promise.all([fetch('./data/catalog.json').then(r=>r.json()),fetch('./data/city-manifest.json').then(r=>r.json()),unzip('./data/city-metadata.json.gz'),unzip(profile.terrain,false)]);

 const scene=new T.Scene();scene.background=new T.Color('#e5eef1');

 const renderer=new T.WebGLRenderer({antialias:profile.antialias,powerPreference:profile.mobile?'low-power':'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,profile.mobile?1:1.25));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor('#e5eef1');$('#map').append(renderer.domElement);

 const camera=new T.OrthographicCamera(-1000,1000,800,-800,1,100000),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.enableRotate=false;controls.screenSpacePanning=false;controls.minZoom=.1;controls.maxZoom=18;controls.mouseButtons={LEFT:T.MOUSE.PAN,MIDDLE:T.MOUSE.DOLLY,RIGHT:T.MOUSE.PAN};controls.touches={ONE:T.TOUCH.PAN,TWO:T.TOUCH.DOLLY_PAN};

 scene.add(new T.HemisphereLight('#f4f8ff','#b2ba9b',2.15));const sun=new T.DirectionalLight('#ffffff',2.1);sun.position.set(-10000,16000,6000);scene.add(sun);

 const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.95,side:T.DoubleSide});const facadePalette=['#d4d7ce','#bfcfc6','#c6d3d9','#e0ddd0','#c7cebf','#c2ccbd','#d6cccb','#c0c8ca'];const facadeMaterials=facadePalette.map(mat);const materials=[...facadeMaterials,mat('#c5c8bd'),mat('#555c5d'),mat('#8da46f'),mat('#d2d0bd'),mat('#4c90b1')];const roads=createRoadMaterials();for(let i=13;i<32;i++)materials[i]=roads[i-13]||materials[11];const context=contextMaterials();for(let i=0;i<context.length;i++)materials[32+i]=context[i];

 const groundMesh=unpackTerrain(terrainBytes,materials)||(()=>{const headerLength=new DataView(terrainBytes.buffer,terrainBytes.byteOffset).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(terrainBytes.subarray(4,4+headerLength))),floats=new Float32Array(terrainBytes.buffer,terrainBytes.byteOffset+4+headerLength),buffer=new T.InterleavedBuffer(floats,6),groundGeo=new T.BufferGeometry();groundGeo.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));groundGeo.setAttribute('normal',new T.InterleavedBufferAttribute(buffer,3,3));for(const[m,start,count]of head.groups)groundGeo.addGroup(start,count,m);groundGeo.computeBoundingSphere();return chunkTerrain(groundGeo,materials);})();scene.add(groundMesh);const terrainOverview=groundMesh.clone();terrainOverview.visible=false;scene.add(terrainOverview);

 const back=new T.Mesh(new T.PlaneGeometry(140000,140000),mat('#d9dfcd'));back.rotation.x=-Math.PI/2;back.position.y=-7;scene.add(back);

 const city=new CityStream(scene,materials,manifest);city.update=(x,z)=>{city.focus=[x,z]};

 for(const[key,m]of Object.entries(meta.tiles)){city.loaded.set(key,{meta:m,lod:'high',style:'variants',collisions:[],group:new T.Group(),pilot:{count:m.modelPlacements?.filter(Boolean).length||m.boxes.length}})}

 const operational=data.sites.filter(p=>p.status==='operational'&&p.polygons.length);city.modelHint=(x,z,h)=>operational.some(p=>contains(p,x,z))?(h>28?'apartment':'institution'):null;

 status.textContent='Opening Amaravati…';const buildings=await setupCityBuildings(city,scene,profile);const activity=buildConstruction(scene,city,data.sites);const crews=buildGraphicActivity(scene,data.sites,activity.graphicsBySite);city.generation++;

 const outlineMaterial=new T.LineBasicMaterial({color:'#6c9585',transparent:true,opacity:.65});for(const poly of data.capitalBoundary)for(const ring of poly){const points=ring.map(([x,z])=>new T.Vector3(x,(city.ground(x,z)||0)+1,z));scene.add(new T.Line(new T.BufferGeometry().setFromPoints(points),outlineMaterial))}

 let running=true,seconds=0,last=performance.now(),lastDraw=0,selected=null,filter='all',angle=0,viewHeight=2200,tween=null,lastLabel=0,frames=0;let labels=[],lastLabelView='';

 const corePhotos={'agc-e-01b':['assembly-site','https://x.com/IndiaInfra02/status/2055310148810461537'],'agc-f-01':['high-court-site','https://x.com/PrajaRajadhani/status/1996756077548081560'],'agc-e-11':['secretariat-aerial','https://x.com/IndiaInfra02/status/2050598731540746748'],'agc-e-12':['secretariat-core','https://x.com/AP_CRDANews/status/2037157549225672726']};

 const focusTarget=new T.Vector3(-12800,0,-1950),raycaster=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0),groundHit=new T.Vector3();

 function setCamera(x,z,height=1800,instant=false){const y=city.ground(x,z)||0;if(instant){controls.target.set(x,y,z);viewHeight=height;camera.zoom=1;placeCamera();}else tween={start:performance.now(),from:controls.target.clone(),to:new T.Vector3(x,y,z),fromH:viewHeight/camera.zoom,toH:height};}

 function placeCamera(){const aspect=innerWidth/innerHeight;camera.left=-viewHeight*aspect/2;camera.right=viewHeight*aspect/2;camera.top=viewHeight/2;camera.bottom=-viewHeight/2;camera.position.set(controls.target.x+Math.sin(angle)*18000,controls.target.y+8000,controls.target.z+Math.cos(angle)*18000);camera.lookAt(controls.target);camera.updateProjectionMatrix();controls.update();camera.updateMatrixWorld();const north=new T.Vector3(0,0,-1).transformDirection(camera.matrixWorldInverse),bearing=Math.atan2(north.x,north.y)*180/Math.PI;$('#north-arrow').style.transform=`rotate(${bearing}deg)`;$('#north-up').title=Math.abs(bearing)<.1?'North is up. Click to reset orientation.':'Reset map to north up';renderer.domElement.dataset.northBearing=bearing.toFixed(2);renderer.domElement.dataset.cameraElevation=(Math.atan2(camera.position.y-controls.target.y,Math.hypot(camera.position.x-controls.target.x,camera.position.z-controls.target.z))*180/Math.PI).toFixed(2)}

 setCamera(focusTarget.x,focusTarget.z,2200,true);

 function overview(){angle=0;const[a,b,c,d]=manifest.bounds;setCamera((a+c)/2,(b+d)/2,Math.max(d-b,(c-a)/(innerWidth/innerHeight))*.95)}

 function hideCatalog(){$('#catalog').hidden=true;$('#projects-open').setAttribute('aria-expanded','false')}

 function openDetails(site,fly=true){selected=site;hideCatalog();$('#details').hidden=false;document.body.classList.add('details-open');$('#detail-name').textContent=placeName(site);const tag=$('#detail-status');tag.className='status-tag '+site.status;tag.textContent=statusLabel(site);$('#detail-description').textContent=placeDescription(site);const facts=$('#detail-facts');facts.replaceChildren();const rows=[['Type',placeType(site)]];for(const[label,value]of rows){const el=document.createElement('div');el.className='fact';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=value;el.append(a,b);facts.append(el)}

  const photo=corePhotos[site.id];$('#site-photo-section').hidden=!photo;if(photo){$('#site-photo').src='./site-images/'+photo[0]+'.jpg';$('#site-photo').alt=site.name+' on site';$('#site-photo-zoom').onclick=()=>{$('#image-title').textContent=site.name+' — on site';$('#image-large').src=$('#site-photo').src;$('#image-credit').textContent='Photo: '+(site.id==='agc-f-01'?'APCRDA via PrajaRajadhani': 'Andhra & Amaravati Updates / Indian Infra');$('#image-source').href=photo[1];$('#image-dialog').showModal()}}

  const ref=site.reference;$('#design-section').hidden=!ref?.imageUrl;$('#design-zoom').hidden=!ref?.imageUrl;$('#design-title').textContent='Architecture';$('#design-year').textContent='';$('#design-caption').textContent=imageCredit(ref?.credit);if(ref?.imageUrl){$('#design-image').src=ref.imageUrl;$('#design-image').alt=placeName(site);$('#design-image').onerror=()=>{$('#design-zoom').hidden=true;$('#design-caption').textContent='Image unavailable.'}}

  $('#detail-sources').replaceChildren();$('#detail-precision').textContent='';$('#detail-locate').hidden=!site.world;$('#detail-locate').disabled=!site.world;$('#detail-locate').textContent='Focus on site';if(fly&&site.world){const b=site.bounds;const width=b?Math.max(b[2]-b[0],b[3]-b[1]):300;const height=corePhotos[site.id]?1100:Math.min(1700,Math.max(350,width*1.65));setCamera(site.world[0]+(innerWidth>800?190*height/innerHeight:0),site.world[1]-(corePhotos[site.id]?90:0),height)}updateSelection();}

 for(const b of document.querySelectorAll('[data-core]'))b.onclick=()=>openDetails(data.sites.find(s=>s.id===b.dataset.core));

 let selectionMesh=null;function updateSelection(){if(selectionMesh){scene.remove(selectionMesh);selectionMesh.geometry.dispose();selectionMesh.material.dispose();selectionMesh=null}if(!selected?.polygons?.length)return;const points=[];for(const poly of selected.polygons){const ring=poly[0];for(let i=1;i<ring.length;i++){const a=ring[i-1],b=ring[i];points.push(a[0],(city.ground(...a)||0)+1.2,a[1],b[0],(city.ground(...b)||0)+1.2,b[1])}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));selectionMesh=new T.LineSegments(g,new T.LineBasicMaterial({color:'#224f42',depthTest:false}));selectionMesh.renderOrder=10;scene.add(selectionMesh)}

 function closeDetails(){selected=null;$('#details').hidden=true;document.body.classList.remove('details-open');updateSelection()}

 $('#details-close').onclick=closeDetails;$('#catalog-close').onclick=hideCatalog;$('#projects-open').onclick=()=>{const p=$('#catalog');p.hidden=!p.hidden;$('#projects-open').setAttribute('aria-expanded',String(!p.hidden));if(!p.hidden&&innerWidth<800)closeDetails()};$('#project-count').textContent=data.sites.length;

 function catalogList(){const list=$('#catalog-list');list.replaceChildren();const sites=data.sites.filter(s=>filter==='all'||filter==='construction'&&s.animationEligible||filter==='operational'&&s.status==='operational'||filter==='planned'&&s.status==='uncertain');for(const s of sites){const b=document.createElement('button');b.className='catalog-row';const key=document.createElement('span');key.className='key '+(s.animationEligible?'construction':s.status==='operational'?'operational':'planned');const copy=document.createElement('span');copy.className='row-copy';const name=document.createElement('strong'),sub=document.createElement('small');name.textContent=placeName(s);sub.textContent=placeType(s);copy.append(name,sub);b.append(key,copy);b.onclick=()=>openDetails(s);list.append(b)}$('#catalog-summary').textContent=`${sites.length} places to explore`;}

 for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)));catalogList()};catalogList();

 const themes=data.districts.map(d=>({...d,world:[d.e,d.s],status:'planned',stageLabel:'Planned thematic city',polygons:[],sources:[{url:d.sourceUrl,label:'Masterplan'}]}));

 const searchItems=[...data.sites,...themes,...data.settlements.map(s=>({...s,world:s.e!==undefined?[s.e,s.s]:s.coordinates?[(s.coordinates[0]-80.607)*111320*Math.cos(16.511*Math.PI/180),-(s.coordinates[1]-16.511)*110540]:null,status:'settlement',stageLabel:'Existing settlement',polygons:[]}))];

 function showResults(){const q=$('#search').value.trim().toLowerCase(),list=$('#search-results');list.replaceChildren();if(!q){list.hidden=true;return}const matches=searchItems.filter(s=>s.name.toLowerCase().includes(q)).slice(0,12);for(const s of matches){const b=document.createElement('button');b.textContent=placeName(s);const small=document.createElement('small');small.textContent=placeType(s);b.append(small);b.onclick=()=>{list.hidden=true;$('#search').value=s.name;if(s.status==='settlement'){if(s.world)setCamera(...s.world,1600)}else openDetails(s)};list.append(b)}if(!matches.length){const p=document.createElement('p');p.className='secondary';p.style.padding='0 12px';p.textContent='No places found.';list.append(p)}list.hidden=false}

 $('#search').oninput=showResults;$('#search').onkeydown=e=>{if(e.key==='Escape')$('#search-results').hidden=true;if(e.key==='Enter')$('#search-results button')?.click()};document.addEventListener('pointerdown',e=>{if(!$('#searchbox').contains(e.target))$('#search-results').hidden=true});

 function addLabel(site,kind,priority){if(!site.world)return;const el=document.createElement('button');el.className='map-label '+kind;el.textContent=placeName(site);el.title=site.name;el.setAttribute('aria-label',site.name);if(kind==='theme'){const small=document.createElement('small');small.textContent='Planned city';el.prepend(small)}el.onclick=e=>{e.stopPropagation();if(kind==='settlement')setCamera(...site.world,1600);else openDetails(site)};$('#labels').append(el);labels.push({site,kind,priority,el,width:Math.min(280,Math.max(80,site.name.length*7.2+20)),visible:null,transform:'',point:new T.Vector3(site.world[0],(city.ground(...site.world)||0)+(kind==='theme'?20:site.animationEligible?(corePhotos[site.id]?190:100):30),site.world[1])})}

 for(const s of data.sites)addLabel(s,s.status==='operational'?'operational':s.animationEligible?'construction':'planned',s.status==='construction'?4:s.status==='operational'?3:1);for(const s of themes)addLabel(s,'theme',2);for(const s of searchItems.filter(s=>s.status==='settlement'))addLabel(s,'settlement',0);

 const temp=new T.Vector3();function updateLabels(now){const labelView=[camera.position.x.toFixed(1),camera.position.y.toFixed(1),camera.position.z.toFixed(1),viewHeight/camera.zoom,angle,innerWidth,innerHeight,selected?.id].join(':');if(labelView===lastLabelView)return;lastLabelView=labelView;lastLabel=now;const occupied=[],span=viewHeight/camera.zoom;const list=[...labels].sort((a,b)=>Number(b.site===selected)-Number(a.site===selected)||b.priority-a.priority);for(const l of list){if(l.selected!==(l.site===selected)){l.selected=l.site===selected;l.el.classList.toggle('selected',l.selected)}const p=temp.copy(l.point).project(camera),x=(p.x*.5+.5)*innerWidth,y=(-p.y*.5+.5)*innerHeight;let visible=p.z>-1&&p.z<1&&x>0&&x<innerWidth&&y>0&&y<innerHeight;if(l.kind==='theme')visible=visible&&span>3500;if(l.kind==='settlement')visible=visible&&span>3000;if(l.site.status==='mapped-construction')visible=visible&&span<3200;const w=l.width,h=l.kind==='theme'?49:28,b=[x-w/2,y-h,x+w/2,y];if(visible&&l.site!==selected&&occupied.some(a=>b[0]<a[2]+8&&b[2]>a[0]-8&&b[1]<a[3]+7&&b[3]>a[1]-7))visible=false;if(l.visible!==visible){l.visible=visible;l.el.style.display=visible?'block':'none'}if(visible){const tr=`translate(${Math.round(x-w/2)}px,${Math.round(y-h)}px)`;if(l.transform!==tr){l.transform=tr;l.el.style.transform=tr}occupied.push(b)}}}

 $('#overview').onclick=overview;$('#reset-view').onclick=()=>{angle=0;setCamera(-12800,-1950,2200)};$('#north-up').onclick=()=>{angle=0;placeCamera()};$('#activity').onclick=()=>{running=!running;$('#activity').textContent=running?'Pause activity':'Resume activity';$('#activity').setAttribute('aria-pressed',String(running));renderer.domElement.dataset.animationsRunning=String(running)};$('#zoom-in').onclick=()=>{camera.zoom=Math.min(18,camera.zoom*1.4);camera.updateProjectionMatrix()};$('#zoom-out').onclick=()=>{camera.zoom=Math.max(.1,camera.zoom/1.4);camera.updateProjectionMatrix()};$('#rotate').onclick=()=>{angle+=Math.PI/2;placeCamera()};$('#detail-locate').onclick=()=>selected&&openDetails(selected,true);$('#legend-expand').onclick=()=>{$('#legend-more').hidden=!$('#legend-more').hidden;$('#map-legend').classList.toggle('legend-expanded',!$('#legend-more').hidden)};

 function about(){$('#about-dialog').showModal()}$('#about-open').onclick=about;$('#credits-open').onclick=()=>location.href='./credits.html';$('#about-close').onclick=()=>$('#about-dialog').close();$('#about-coverage').textContent='';

 $('#design-zoom').onclick=()=>{const r=selected?.reference;if(!r?.imageUrl)return;$('#image-title').textContent=selected.name;$('#image-large').src=r.imageUrl;$('#image-large').alt=placeName(selected);$('#image-credit').textContent=imageCredit(r.credit);$('#image-source').href=safeUrl(r.sourceUrl);$('#image-dialog').showModal()};$('#image-close').onclick=()=>$('#image-dialog').close();

 let down=null;renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6){down=null;return}down=null;raycaster.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1),camera);if(raycaster.ray.intersectPlane(plane,groundHit)){const matches=data.sites.filter(s=>contains(s,groundHit.x,groundHit.z));matches.sort((a,b)=>((a.bounds?.[2]-a.bounds?.[0])*(a.bounds?.[3]-a.bounds?.[1])||Infinity)-((b.bounds?.[2]-b.bounds?.[0])*(b.bounds?.[3]-b.bounds?.[1])||Infinity));if(matches.length)openDetails(matches[0],false)}});

 controls.addEventListener('start',()=>tween=null);addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);placeCamera()});addEventListener('keydown',e=>{if(e.key==='Escape'){hideCatalog();closeDetails()}});

 city.modelDetailRange=850;renderer.render(scene,camera);status.hidden=true;renderer.domElement.dataset.ready='true';renderer.domElement.dataset.sites=activity.animatedCount;renderer.domElement.dataset.recordedBuildings=manifest.buildings;renderer.domElement.dataset.cranes=activity.cranes;renderer.domElement.dataset.hoists=activity.hoists;renderer.domElement.dataset.workers=crews.workers;renderer.domElement.dataset.excavators=crews.excavators;renderer.domElement.dataset.illustratedStructures=activity.illustratedStructures;

 const viewRay=new T.Raycaster(),viewHit=new T.Vector3(),viewPlane=new T.Plane(new T.Vector3(0,1,0),0);let lastView='';

 function updateVisibleArea(){camera.updateMatrixWorld();const bounds=[Infinity,Infinity,-Infinity,-Infinity];for(const xx of[-1,1])for(const yy of[-1,1]){viewRay.setFromCamera(new T.Vector2(xx,yy),camera);if(viewRay.ray.intersectPlane(viewPlane,viewHit)){bounds[0]=Math.min(bounds[0],viewHit.x);bounds[1]=Math.min(bounds[1],viewHit.z);bounds[2]=Math.max(bounds[2],viewHit.x);bounds[3]=Math.max(bounds[3],viewHit.z)}}const guard=700,cell=250;city.viewBounds=[Math.floor((bounds[0]-guard)/cell)*cell,Math.floor((bounds[1]-guard)/cell)*cell,Math.ceil((bounds[2]+guard)/cell)*cell,Math.ceil((bounds[3]+guard)/cell)*cell];city.pixelsPerMetre=innerHeight/(viewHeight/camera.zoom);city.overview=viewHeight/camera.zoom>8000;groundMesh.visible=!city.overview;terrainOverview.visible=city.overview;if(city.overview)city.viewBounds=[manifest.bounds[0]-750,manifest.bounds[1]-750,manifest.bounds[2]+750,manifest.bounds[3]+750];city.viewKey=city.overview?'whole-city-far':city.viewBounds.join(':')+':'+Math.round(city.pixelsPerMetre*10);}

 let lastStats=0;function frame(now){requestAnimationFrame(frame);const dt=Math.min(.08,(now-last)/1000);last=now;if(document.hidden)return;if(running)seconds+=dt;

  if(tween){const t=Math.min(1,(now-tween.start)/900),s=t*t*(3-2*t);controls.target.lerpVectors(tween.from,tween.to,s);viewHeight=tween.fromH+(tween.toH-tween.fromH)*s;camera.zoom=1;placeCamera();if(t===1)tween=null}else controls.update();if(now-lastDraw<32)return;lastDraw=now;

  activity.update(seconds,controls.target,viewHeight/camera.zoom);crews.update(seconds);updateVisibleArea();const detailRange=viewHeight/camera.zoom<3000?850:viewHeight/camera.zoom<8000?350:100;if(city.modelDetailRange!==detailRange){city.modelDetailRange=detailRange;city.generation++}buildings.update({position:controls.target},now);updateLabels(now);renderer.render(scene,camera);frames++;

  if(now-lastStats>1000){lastStats=now;const metres=viewHeight/camera.zoom*100/innerHeight,scale=metres>1000?`${(metres/1000).toFixed(1)} km`:`${Math.round(metres/10)*10} m`;$('#map-scale').textContent=scale;renderer.domElement.dataset.animationSeconds=seconds.toFixed(3);renderer.domElement.dataset.frames=frames;renderer.domElement.dataset.drawCalls=renderer.info.render.calls;renderer.domElement.dataset.triangles=renderer.info.render.triangles;renderer.domElement.dataset.visibleBuildings=city.visibleBuildingCount;renderer.domElement.dataset.cameraE=controls.target.x.toFixed(2);renderer.domElement.dataset.cameraS=controls.target.z.toFixed(2)}

 }requestAnimationFrame(frame);

 const initialSite=new URLSearchParams(location.search).get('site');if(initialSite){const s=data.sites.find(s=>s.id===initialSite);if(s)openDetails(s)}

 window.amaravatiAtlas={city,scene,camera,controls,data,activity,get running(){return running},overview,select:id=>{const s=data.sites.find(p=>p.id===id)||themes.find(p=>p.id===id);if(s)openDetails(s)},get selection(){return selected}};

}

