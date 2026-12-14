import {installZoneLayer} from './zone-layer.js';
import {installFlowNavigation} from './flow-navigation.js?v=844588ac3f';
import {installPlotContext} from './plot-inspect.js';
import {createDevelopmentFilter,initialConfirmedBuildings} from './development-filter.js';
import {installTransportGuide} from './transport-guide.js';
import {makeTransportNetwork} from './transport-network.js';
import {buildSkyLife} from './sky-life.js?v=41eef6ed76';
import {installMobilePanels} from './mobile-panels.js?v=50d34a775f';
import {unpackArchitecture} from './architecture-cache.js?v=d8e673660f';
import {installFeedback} from './feedback.js?v=8fbead1c5d';
import {buildRoadDetails,unpackRoadGeometry} from './road-details.js?v=b303144cc3';
import {buildParkAmenities} from './park-amenities.js?v=34221f25d6';
import {installNavigation} from './navigation.js?v=844588ac3f';
import {makeNaturalWaterMask} from './water-mask.js?v=4dd1858498';
import {buildThemeVenues} from './theme-venues.js?v=388b182362';
import {installJoyride} from './joyride.js?v=ada3c05a7d';
import {getRenderProfile,renderPixelRatio} from './profile.js?v=e1536e9f2a';
import {unpackTerrain} from './packed-terrain.js?v=2825cf706a';
import {installWalkPlacement} from './walk-placement.js?v=996988d27f';
import {presentationViews} from './presentation-views.js';
import {installCityGuide} from './city-guide.js?v=76f321169d';
import {installPhoneCanopies,preparePhoneCanopies} from './phone-canopies.js?v=366270969a';
import {installMobileTrees} from './mobile-trees.js?v=f53a11c405';
import {placeType,placeDescription,statusLabel} from '../place-copy.js?v=a5f05cd821';

import * as T from 'three';

import {OrbitControls} from 'three/addons/OrbitControls.js';


import {CityStream} from '../stream.js';

import {setupCityBuildings,prepareCityBuildingAssets} from '../city-buildings.js?v=bd65c11731';

import {contextMaterials} from '../context.js';

import {createRoadMaterials} from '../road-materials.js';

import {chunkTerrain} from '../terrain-chunks.js';

import {createMaterials,terrainMaterial,withLakeMask,withRoadAtlas} from './materials.js?v=9033d8433c';

import {buildCompletedCity,applyArchitectureMaterial} from './buildings.js?v=34df09216f';

import {buildLandscape} from './landscape.js?v=ebabca76d4';

import {buildStreetLife} from './street-life.js?v=bbc44054df';

import {buildStreetscape} from './streetscape.js?v=ba88420032';

import {upgradeNearbySurfaces} from './surface-detail.js';
import {installBotanical} from './botanical.js?v=150c21d418';

import {buildAtmosphere} from './atmosphere.js?v=9b54c1eb5c';

import {buildPlannedUrban,unpackUrbanWater} from './urban.js?v=4bd4452502';

const profile=getRenderProfile({userAgent:navigator.userAgent,mobileHint:navigator.userAgentData?.mobile||false,viewportWidth:innerWidth,viewportHeight:innerHeight,touchPoints:navigator.maxTouchPoints,coarsePointer:matchMedia('(pointer: coarse)').matches,deviceMemory:navigator.deviceMemory,forceMobile:new URLSearchParams(location.search).get('quality')==='mobile'});
const PI=Math.PI,$=s=>document.querySelector(s),message=$('#load-message');

// A landing-only orbit yields permanently to the first deliberate interaction, including during loading.
let landingOrbitStopped=false;
const landingInteraction=new AbortController();
const stopLandingOrbit=()=>{landingOrbitStopped=true;landingInteraction.abort();};
for(const type of ['pointerdown','touchstart','wheel','keydown','click','input','change'])addEventListener(type,stopLandingOrbit,{capture:true,passive:true,signal:landingInteraction.signal});


const DATA_VERSIONS={"./data/urban-water-mobile.bin.gz":"03dc4b36fb","./data/planned-urban-ready.json.gz":"bdd6107117","./data/road-geometry-v4.bin.gz":"1d13135c44","./data/architecture-mobile-v2.bin.gz":"3ad6ceabb9","./data/architecture-desktop-v2.bin.gz":"c219de50c7","./data/architecture-mobile.bin.gz":"e8a8f59f47","./data/architecture-desktop.bin.gz":"126227ea6f","./data/road-render.json.gz":"de28d01a97","./data/road-geometry.bin.gz":"494cf8570a","./data/address-places.json":"d16748de35","./data/road-details.json.gz":"98b9c52fe5","./data/park-amenities.json":"b8cb3ae704","./data/navigation-graph.json.gz":"fabcb13f66","./data/plots/manifest.json":"af10101840","./data/natural-water.json.gz":"66c34bffd4","./data/theme-venues.json":"14c297bdb1","./data/scene-layout.json.gz":"f50ca54492","./data/catalog.json":"bd7d46ced4","./data/completed-projects.json":"4abc9a1689","./data/city-manifest.json":"039e8fc2ca","./data/city-metadata.json.gz":"83bd7db8ca","./data/planned-urban.json.gz":"5ff55e9197","./data/overview-mobile-fast.bin.gz":"384b386780","./data/overview-mobile.bin.gz":"9c204ce623","./data/overview-fast.bin.gz":"f7a0011b88"};
const dataUrl=url=>url+(url.includes('?')?'&':'?')+'v='+(DATA_VERSIONS[url]||'1');
const startupAt=performance.now(),startupPhases=[];let phaseAt=startupAt;const phase=name=>{const at=performance.now();startupPhases.push({name,ms:Math.round(at-phaseAt)});phaseAt=at;};
const yieldStartup=()=>new Promise(resolve=>setTimeout(resolve,0));
const json=async url=>{const r=await fetch(dataUrl(url));if(!r.ok)throw Error(`${url}: ${r.status}`);return r.json()};

async function unzip(url,parse=true){const r=await fetch(dataUrl(url));if(!r.ok)throw Error(`${url}: ${r.status}`);let b=new Uint8Array(await r.arrayBuffer());if(b[0]===31&&b[1]===139)b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());return parse?JSON.parse(new TextDecoder().decode(b)):b;}

try{await main()}catch(e){console.error(e);message.textContent='The city could not open: '+e.message;$('#loading progress').remove();}

async function main(){
 // The original dock controls which modes are offered by every city UI.
 const walkUI=!document.querySelector('button[data-mode="walk"]').disabled;

 const renderer=new T.WebGLRenderer({antialias:profile.antialias,powerPreference:profile.mobile?'low-power':'high-performance'});renderer.setPixelRatio(renderPixelRatio(profile,innerWidth,innerHeight,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=profile.shadows;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;$('#world').append(renderer.domElement);phase('webgl');

 const scene=new T.Scene();scene.fog=new T.FogExp2(0xc8c7b1,.00015);const camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.3,28000);const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.09;controls.minDistance=10;controls.maxDistance=14000;controls.maxPolarAngle=PI/2-.025;

 const existingAssetTask=prepareCityBuildingAssets(profile),phoneCanopyTask=profile.mobile?preparePhoneCanopies():null;
 const [data,extra,manifest,meta,terrainBytes,m,urbanData,layout,themeDefinitions,naturalWaterData,parkDefinitions,roadDefinitions,roadGeometryBytes,architectureBytes,urbanWaterBytes]=await Promise.all([json('./data/catalog.json'),json('./data/completed-projects.json'),json('./data/city-manifest.json'),unzip('./data/city-metadata.json.gz'),unzip(profile.terrain,false),createMaterials(renderer,scene,profile),unzip('./data/planned-urban-ready.json.gz'),unzip('./data/scene-layout.json.gz'),json('./data/theme-venues.json'),unzip('./data/natural-water.json.gz'),json('./data/park-amenities.json'),unzip('./data/road-render.json.gz'),unzip('./data/road-geometry-v5.bin.gz',false),unzip('./data/architecture-'+(profile.mobile?'mobile':'desktop')+'-v2.bin.gz',false),(profile.mobile?unzip('./data/urban-water-mobile.bin.gz',false):null),existingAssetTask,phoneCanopyTask]);phase('assets-fetch-decompress-parse');urbanData.layout=layout;const naturalWaterAt=makeNaturalWaterMask(naturalWaterData);

 message.textContent='Loading…';

 const atmosphere=buildAtmosphere(scene);

 const skyLight=new T.HemisphereLight(0xdceaff,0x6b7955,1.4);scene.add(skyLight);const sun=new T.DirectionalLight(0xffead0,3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-240,right:240,top:240,bottom:-240,near:1,far:1500});sun.shadow.bias=-.00008;sun.shadow.normalBias=.15;scene.add(sun,sun.target);

 const basic=c=>new T.MeshStandardMaterial({color:c,roughness:.85});const materials=[...Array.from({length:8},()=>basic(0xd5d5c6)),m.concrete,m.asphalt,terrainMaterial(m.grass,4),terrainMaterial(m.stone,8),m.water];const roads=createRoadMaterials();for(let i=13;i<32;i++)materials[i]=roads[i-13]||materials[11];const context=contextMaterials();for(let i=0;i<context.length;i++)materials[32+i]=context[i];for(const i of[42,43,44])materials[i]=terrainMaterial(m.grass,i===42?6:10);materials[9]=terrainMaterial(m.grass,6);materials[12]=m.water;materials[32]=m.water;

 const assembly=data.sites.find(s=>s.id==='agc-e-01b');

 for(let i=0;i<materials.length;i++)materials[i]=withRoadAtlas(withLakeMask(materials[i],assembly.world[0],assembly.world[1]),m.roadAtlas,i>=13&&i<32);

 const terrain=unpackTerrain(terrainBytes,materials,{omitMaterials:[9,...Array.from({length:19},(_,i)=>13+i),42,43,44]})||(()=>{const headerLength=new DataView(terrainBytes.buffer,terrainBytes.byteOffset).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(terrainBytes.subarray(4,4+headerLength))),floats=new Float32Array(terrainBytes.buffer,terrainBytes.byteOffset+4+headerLength),buffer=new T.InterleavedBuffer(floats,6),groundGeo=new T.BufferGeometry();groundGeo.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));groundGeo.setAttribute('normal',new T.InterleavedBufferAttribute(buffer,3,3));for(const[idx,start,count]of head.groups)groundGeo.addGroup(start,count,idx);groundGeo.computeBoundingSphere();return chunkTerrain(groundGeo,materials);})();terrain.traverse(o=>{if(o.isMesh)o.receiveShadow=true});scene.add(terrain);phase('terrain');await yieldStartup();

 const city=new CityStream(scene,materials,manifest);for(const[key,value]of Object.entries(meta.tiles))city.loaded.set(key,{meta:value,lod:'high',style:'variants',collisions:[],group:new T.Group(),pilot:{count:value.boxes.length}});city.update=(x,z)=>{city.focus=[x,z]};

 const heritage=new CityStream(scene,materials,{...manifest,bundleRoot:'./data/heritage/bundles/',tiles:Object.fromEntries(['-38_-12','-38_-11','-38_-10','-37_-12','-37_-11','-37_-10','-36_-12','-36_-11','-36_-10'].map(k=>[k,{n:1}]))});heritage.roadMaterials=roads;
 phase('metadata-index');const architecture=buildCompletedCity(scene,city,data.sites,m,extra.additionalProjects,{...profile,preparedArchitecture:await unpackArchitecture(architectureBytes,m,applyArchitectureMaterial)});phase('architecture');await yieldStartup();

 const themeVenues=buildThemeVenues(scene,city,architecture,m,urbanData,themeDefinitions,{...profile,preparedThemes:architecture.preparedThemes});

 phase('thematic-models');buildParkAmenities(city,architecture,m,urbanData,parkDefinitions);phase('park-amenities');
 const assemblyModel=architecture.models.find(r=>r.canopy);
 const urban=buildPlannedUrban(scene,city,architecture,m,urbanData,{...profile,preparedWater:urbanWaterBytes?await unpackUrbanWater(urbanWaterBytes):null});phase('urban-districts');await yieldStartup();

 const existing=await setupCityBuildings(city,scene,profile);phase('existing-building-assets');message.textContent='Loading…';

 const landscape=buildLandscape(scene,city,architecture,m,urban,{impostors:true,preparedPoints:[...urbanData.layout.trees,...architecture.models.flatMap(r=>r.projectTrees||[])]});phase('landscape');const street=buildStreetLife(scene,city,architecture,m,urbanData,profile);phase('street-life');let streetscape={root:new T.Group(),surface:()=>null,update:()=>{}};const buildSecondaryScenery=()=>{streetscape=buildStreetscape(scene,city,architecture,m,street.roads.filter(r=>!r.regional));streetscape.root.visible=!gallery;skyLife=buildSkyLife(scene,city,urban,architecture,data,profile);skyLife.applyCloudShade(terrain);skyLife.applyCloudShade(roadDetails.root);for(const o of urban.root.children)if(!o.isInstancedMesh)skyLife.applyCloudShade(o);skyLife.setEnabled(skyEnabled&&!gallery);skyLife.update(0,camera,day);canvas.dataset.skyReadyMs=String(Math.round(performance.now()));dirtyShadows=true;canvas.dataset.secondarySceneryMs=String(Math.round(performance.now()));};phase('streetscape');assemblyModel.entrance=[assembly.world[0],assembly.world[1]-310];message.textContent='Loading…';let botanical=profile.mobile?await installPhoneCanopies(landscape,{assets:phoneCanopyTask}):await installMobileTrees(landscape,{mobile:false}),botanicalRequested=false,surfaceDetailRequested=false;phase('tree-assets-and-batches');
 function ensureBotanical(){if(!surfaceDetailRequested&&quality!=='low'){surfaceDetailRequested=true;upgradeNearbySurfaces(scene,m,{...profile,saveData:navigator.connection?.saveData}).then(result=>canvas.dataset.detailSurfaces=String(result.upgraded)).catch(()=>{});}if(profile.constrained||botanicalRequested)return;botanicalRequested=true;installBotanical(landscape,m,botanical,profile).then(detail=>{botanical=detail;dirtyShadows=true;}).catch(error=>console.warn('Detailed trees unavailable',error));}

 const activeModels=architecture.models.filter(r=>!r.unlocated),groups=[...architecture.models];

 // Existing campuses retain mapped building footprints; no fictional replacement campus is inserted.

 for(const site of data.sites.filter(s=>s.status==='operational'&&!groups.some(r=>r.site.id===s.id)))groups.push({site,group:{position:new T.Vector3(site.world[0],city.ground(...site.world)||0,site.world[1])},height:35,radius:180,entrance:[site.world[0],site.bounds[1]-10],design:'Existing campus buildings from the recorded regional map; individual facades generalized.',existing:true});

 let transport=null,transportScenery=null;let plotContext=null;let navigation=null,zoning=null,mobilePanels=null,skyLife=null,cityGuide=null;
 let selected=architecture.models.find(r=>r.canopy),mode='orbit',quality='balanced',time=0,day=14,drag=null,yaw=0,pitch=0,last=performance.now(),lastStats=0,frameCount=0,cutaway=false,gallery=false,trafficEnabled=true,treesEnabled=true,labelsEnabled=true,skyEnabled=true,tween=null,dirtyShadows=true;

 const developmentFilter=createDevelopmentFilter({architecture,urban,city,existing});
 const developmentParams=new URLSearchParams(location.search);
 developmentFilter.set(initialConfirmedBuildings(developmentParams));
 if(developmentParams.has('plots')&&developmentFilter.confirmedOnly){const url=new URL(location.href);url.searchParams.set('development','confirmed');history.replaceState(null,'',url);}$('#confirmed-buildings-toggle').checked=developmentFilter.confirmedOnly;
 const keys=new Set(),sunFocus=new T.Vector3(Infinity,0,Infinity);
 const panelIds=['projects','building-info','environment','city-guide','navigation','address-explorer','plot-workspace','feedback'];
 function displayPanel(id=null){navigation?.syncPanel(id);mobilePanels?.open(id);$('#open-navigation').setAttribute('aria-expanded',String(id==='navigation'));$('#open-address-explorer').setAttribute('aria-expanded',String(id==='address-explorer'));$('#open-feedback').setAttribute('aria-expanded',String(id==='feedback'));if(id){placement?.cancel();plotContext?.cancel();}keys.clear();drag=null;document.exitPointerLock?.();for(const name of panelIds)$('#'+name).hidden=name!==id;
  // Button, map inspection, long press, and plot tools all enter here.
  if(id==='address-explorer')setConfirmedBuildings(true);
  document.body.classList.toggle('panel-open',Boolean(id));$('#open-guide').setAttribute('aria-expanded',String(id==='city-guide'));$('#open-projects').setAttribute('aria-expanded',String(id==='projects'));$('#open-settings').setAttribute('aria-expanded',String(id==='environment'));if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||'')&&document.activeElement.closest('.panel')?.id!==id)document.activeElement.blur();}
 let libraryReturn=null;try{const address=new URL(new URLSearchParams(location.search).get('returnTo')||'',location.href);if(address.origin===location.origin&&address.pathname.endsWith('/model-library.html'))libraryReturn={label:'Model library',open:()=>location.assign(address.href)};}catch{}
 const flow=installFlowNavigation({panelIds,externalReturn:libraryReturn,show:displayPanel,readView:()=>({selected,mode,confirmed:developmentFilter.confirmedOnly,position:camera.position.clone(),target:controls.target.clone(),rotation:camera.quaternion.clone(),url:location.href,map2D:navigation?.mapActive,mapView:navigation?.mapView,overlay:navigation?.toolsOverlay}),restoreView:(view,id)=>{if(!view)return;setConfirmedBuildings(id==='address-explorer'||view.confirmed);selected=view.selected;if(id==='building-info')details(selected);setMode(view.mode);showGallery(Boolean(selected.unlocated));tween=null;camera.position.copy(view.position);controls.target.copy(view.target);camera.quaternion.copy(view.rotation);const e=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');yaw=e.y;pitch=e.x;if(view.mode==='orbit')controls.update();history.replaceState(null,'',view.url);navigation?.setToolsOverlay({...view.overlay,focus:false});navigation?.restorePanel(id,view.map2D,view.mapView);}});
 function showPanel(id=null){if(!id)navigation?.hideMap();flow.show(id);}
 showPanel.map=()=>flow.map();showPanel.back=()=>flow.back();showPanel.reset=()=>flow.reset();showPanel.checkpoint=restore=>flow.checkpoint(restore);showPanel.register=(id,capture)=>flow.register(id,capture);
 function togglePanel(id){showPanel($('#'+id).hidden?id:null);}


 function ground(x,z,foot=camera.position.y-1.72){return streetscape.surface(x,z)??urban.surface(x,z)??street.surface(x,z)??Math.max(heritage.surface(x,z,foot)??-Infinity,architecture.surface(x,z,foot));}

 function setMode(value,landing=null){plotContext?.cancel();navigation?.stop(false);placement?.cancel();mode=value;camera.near=value==='walk'?.15:2;camera.far=28000;controls.maxDistance=14000;camera.updateProjectionMatrix();const shadowExtent=value==='walk'?95:240;Object.assign(sun.shadow.camera,{left:-shadowExtent,right:shadowExtent,top:shadowExtent,bottom:-shadowExtent});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=value==='walk'?.04:.15;dirtyShadows=true;keys.clear();drag=null;tween=null;document.exitPointerLock?.();controls.enabled=value==='orbit';document.body.classList.toggle('immersive',value!=='orbit');$('#crosshair').hidden=value==='orbit';$('#walk-controls').hidden=value==='orbit';$('#altitude-controls').hidden=value!=='fly';document.body.dataset.mode=value;document.querySelectorAll('button[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===value)));

  if(value==='walk'){ensureBotanical();const[x,z]=landing||selected.entrance;camera.position.set(x,ground(x,z)+1.72,z);camera.lookAt(selected.group.position.clone().add(new T.Vector3(0,6,0)));}

  if(value==='fly')camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+15);

  const e=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');yaw=e.y;pitch=value==='walk'?0:e.x;

  $('#hint').textContent='';

 }

 function showGallery(value){gallery=value;if(zoning)zoning.root.visible=zoning.enabled&&!value;skyLife?.setEnabled(skyEnabled&&!gallery);terrain.visible=!value;existing.root.visible=!value;landscape.root.visible=!value&&treesEnabled;urban.root.visible=!value;street.root.visible=!value;streetscape.root.visible=!value;for(const r of architecture.models)r.group.visible=value?r===selected:!r.unlocated&&developmentFilter.allows(r);}

 function focus(record,instant=false){if(cutaway&&!record.canopy){cutaway=false;architecture.setCutaway(false);$('#cutaway').setAttribute('aria-pressed','false');$('#cutaway').textContent='Reveal interior';}selected=record;setMode('orbit');showGallery(Boolean(record.unlocated));const p=record.group.position.clone(),offset=record.site.modelFit?.offset;if(offset)p.add(new T.Vector3(offset[0],0,offset[1]));const h=Math.min(800,Math.max(record.site.modelLayout?12:80,record.height||30)),r=Math.max(record.radius||100,h*.9),portraitFit=Math.max(1,.9/Math.min(1,camera.aspect)),destination=p.clone().add(new T.Vector3(r*1.5,h*.65+r*.55,-r*1.9).multiplyScalar(portraitFit)),target=p.clone().add(new T.Vector3(0,h*.36,0));if(instant){camera.position.copy(destination);controls.target.copy(target);controls.update()}else tween={at:performance.now(),from:camera.position.clone(),to:destination,fromTarget:controls.target.clone(),toTarget:target};



  const u=new URL(location.href);u.searchParams.set('site',record.site.id);if(record.unlocated)u.searchParams.set('view','model');else u.searchParams.delete('view');u.searchParams.delete('district');history.replaceState(null,'',u);dirtyShadows=true;}

 function details(record){$('#route-to-project').hidden=Boolean(record.unlocated||record.site.kind==='district-amenity'||record.site.id==='dhyana-buddha');selected=record;updateProjectNavigation(record);showPanel('building-info');$('#info-name').textContent=record.site.name;$('#info-summary').textContent=placeDescription(record.site);$('#info-summary').hidden=!$('#info-summary').textContent;$('#info-kind').textContent=placeType(record.site).toUpperCase();$('#info-facts').replaceChildren();const documentUrl=record.site.id==='happynest'?'https://www.happynest.live/assets/img/broucher/HAPPYNEST-BROCHURE.pdf':/^agc-[dgh]-/.test(record.site.id)?'https://crda.ap.gov.in/apcrdacommuni/media/apcrdadocs/Amaravati%20Status%20Report%20by%20Commissioner%20APCRDA.pdf#page=32':null;if(documentUrl){const a=document.createElement('a');a.href=documentUrl;a.target='_blank';a.rel='noopener';a.textContent=record.site.id==='happynest'?'HappyNest brochure':'Housing designs · APCRDA';$('#info-facts').append(a);}$('#cutaway').hidden=!record.canopy;$('#walk-here').hidden=!walkUI||Boolean(record.unlocated);focus(record);}

 let projectOrder=[],defaultProjectOrder=[];
 function listProjects(){
  $('#building-count').textContent=groups.filter(developmentFilter.allows).length;projectOrder=[];const q=$('#project-search').value.toLowerCase(),list=$('#project-list');list.replaceChildren();
  const civic=r=>/^(agc-e-|agc-f-01$|governor|central-offices|interim-government$|high-court-existing$|crda-headquarters$)/.test(r.site.id),real=r=>r.site.kind!=='district-amenity';
  const buckets=[['Government core',r=>real(r)&&civic(r)],['Technology & education',r=>real(r)&&(r.site.projectFamily==='Education'||/quantum|bits|vit|srm|amrita|nid|xlri/.test(r.site.id))],['Financial institutions',r=>real(r)&&(r.site.projectFamily==='Finance'||/financial-|rbi-/.test(r.site.id))],['Health campuses',r=>real(r)&&r.site.projectFamily==='Health'],['Hotels & hospitality',r=>real(r)&&r.site.projectFamily==='Hospitality'],['Culture & public spaces',r=>real(r)&&['Culture','Heritage'].includes(r.site.projectFamily)],['Transport & utilities',r=>real(r)&&r.site.projectFamily==='Infrastructure'],['Housing & other projects',real],...data.districts.map(d=>[d.name,r=>r.site.kind==='district-amenity'&&r.site.district===d.id]),['City venues',()=>true]],added=new Set();
  const civicOrder=['agc-e-01b','agc-e-11','agc-e-12','agc-f-01'];
  for(const[name,test]of buckets){const matches=groups.filter(r=>developmentFilter.allows(r)&&!added.has(r)&&test(r)&&r.site.name.toLowerCase().includes(q));if(!matches.length)continue;if(name==='Government core')matches.sort((a,b)=>(civicOrder.includes(a.site.id)?civicOrder.indexOf(a.site.id):99)-(civicOrder.includes(b.site.id)?civicOrder.indexOf(b.site.id):99));const h=document.createElement('p');h.className='group-label';h.textContent=name.toUpperCase();list.append(h);for(const r of matches){projectOrder.push(r);added.add(r);const b=document.createElement('button');b.className='project-row';b.dataset.projectKind=r.site.kind||'project';const strong=document.createElement('strong');strong.textContent=r.site.name;b.append(strong);b.onclick=()=>details(r);list.append(b);}}
  if(!projectOrder.length){const empty=document.createElement('p');empty.className='empty-results';empty.textContent='No matching projects.';list.append(empty);}if(!q)defaultProjectOrder=[...projectOrder];
 }

 function projectQueue(record=selected){return (projectOrder.length>1&&projectOrder.includes(record)?projectOrder:defaultProjectOrder).filter(developmentFilter.allows);}
 function updateProjectNavigation(record){const order=projectQueue(record),index=order.indexOf(record);$('#project-position').textContent=(index+1)+' / '+order.length;$('#project-previous').disabled=$('#project-next').disabled=order.length<2;$('#project-previous').title=order[(index-1+order.length)%order.length]?.site.name||'';$('#project-next').title=order[(index+1)%order.length]?.site.name||'';}
 function stepProject(delta){const order=projectQueue(),index=order.indexOf(selected);if(order.length)details(order[(index+delta+order.length)%order.length]);}
 $('#project-previous').onclick=()=>stepProject(-1);$('#project-next').onclick=()=>stepProject(1);
 addEventListener('keydown',e=>{if(!$('#building-info').hidden&&!document.body.classList.contains('tour-running')&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();stepProject(e.key==='ArrowLeft'?-1:1);}});
 $('#building-count').textContent=groups.length;listProjects();$('#project-search').oninput=listProjects;$('#close-projects').onclick=()=>showPanel();$('#open-projects').onclick=()=>togglePanel('projects');$('#close-info').onclick=()=>showPanel();$('#open-settings').onclick=()=>togglePanel('environment');$('#close-settings').onclick=()=>showPanel();$('#walk-here').onclick=()=>{showPanel.map();setMode('walk');};$('#orbit-here').onclick=()=>{showPanel.map();focus(selected);};$('#cutaway').onclick=()=>{cutaway=!cutaway;architecture.setCutaway(cutaway);if(cutaway){const p=selected.group.position;tween={at:performance.now(),from:camera.position.clone(),to:p.clone().add(new T.Vector3(130,165,-155)),fromTarget:controls.target.clone(),toTarget:p.clone().add(new T.Vector3(0,7,0))};}else focus(selected);$('#cutaway').setAttribute('aria-pressed',String(cutaway));$('#cutaway').textContent=cutaway?'Restore canopy':'Reveal interior';dirtyShadows=true};

 document.querySelectorAll('button[data-mode]').forEach(b=>b.onclick=()=>{showPanel();if(b.dataset.mode==='walk')placement.start();else setMode(b.dataset.mode);});function masterplan(){focus(assemblyModel,true);const p=assemblyModel.group.position;camera.position.set(p.x+1050,p.y+650,p.z+1250);controls.target.set(p.x,p.y+40,p.z+100);controls.update();const u=new URL(location.href);u.searchParams.set('view','masterplan');history.replaceState(null,'',u);}

 $('#home').onclick=()=>{
  showPanel();setConfirmedBuildings(false);masterplan();
  const url=new URL(location.href);
  for(const key of ['plots','plotTool','compareTo','development'])url.searchParams.delete(key);
  history.replaceState(null,'',url);
 };

 $('#quality').value=quality;$('#quality').onchange=e=>{quality=e.target.value;renderer.setPixelRatio(renderPixelRatio(profile,innerWidth,innerHeight,devicePixelRatio,quality));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=profile.shadows&&quality!=='low';sun.shadow.mapSize.setScalar(quality==='high'?4096:2048);sun.shadow.map?.dispose();sun.shadow.map=null;dirtyShadows=true};

 $('#sky-toggle').onchange=e=>{skyEnabled=e.target.checked;skyLife?.setEnabled(skyEnabled&&!gallery);};$('#traffic-toggle').onchange=e=>{trafficEnabled=e.target.checked;street.setEnabled(trafficEnabled)};$('#vegetation-toggle').onchange=e=>{treesEnabled=e.target.checked;landscape.setVisible(treesEnabled&&!gallery)};$('#labels-toggle').onchange=e=>{labelsEnabled=e.target.checked;$('#labels').hidden=!labelsEnabled};

 function lighting(){const angle=(day-6)/14*PI,elevation=Math.max(.04,Math.sin(angle));sun.color.set(day>16.8?0xffc388:day<8?0xffd3aa:0xfff4e7);sun.intensity=Math.max(.07,elevation*3.5);skyLight.color.set(!profile.mobile&&day>16.8?0xffe2bc:0xdceaff);skyLight.intensity=(profile.mobile?.35:.25)+elevation*.88;scene.environmentIntensity=.16+elevation*.68;scene.backgroundIntensity=day>18?Math.max(.025,(20-day)/2):.8;renderer.toneMappingExposure=day>19?1.3:1.05;scene.fog.color.set(day>19?0x263b51:day>16.8?0xc8bfa3:0xbccbd3);m.lamp.emissiveIntensity=day>18?5:1;$('#time-value').value=String(Math.floor(day)).padStart(2,'0')+':'+String(Math.round(day%1*60)).padStart(2,'0');dirtyShadows=true;}

 $('#light-preset').onchange=e=>{day=Number(e.target.value);$('#time').value=day;lighting();};$('#time').value=day;$('#time').oninput=e=>{day=Number(e.target.value);lighting()};lighting();

 const pinRecords=[];for(const r of activeModels){const el=document.createElement('button');el.type='button';el.className='map-pin';el.textContent=r.site.name;el.title=r.site.name;el.dataset.site=r.site.id;el.onclick=()=>details(r);$('#labels').append(el);pinRecords.push({r,el})}

 for(const d of data.districts){const el=document.createElement('button');el.type='button';el.className='map-pin district-pin';el.textContent=d.name;el.title=d.name;el.dataset.district=d.id;el.onclick=()=>cityGuide?.openDistrict(d.id);el.style.borderColor=d.color;$('#labels').append(el);pinRecords.push({r:{site:{name:d.name},group:{position:new T.Vector3(d.e,city.ground(d.e,d.s)||0,d.s)},height:0,district:true},el});}
 const v=new T.Vector3();function labels(){const occupied=[];for(const{r,el}of [...pinRecords].sort((a,b)=>Number(b.r===selected)-Number(a.r===selected)||camera.position.distanceTo(a.r.group.position)-camera.position.distanceTo(b.r.group.position))){el.hidden=true;if(!r.district&&!developmentFilter.allows(r))continue;if(!labelsEnabled||mode!=='orbit'||gallery||(profile.mobile&&occupied.length>=3))continue;const p=r.group.position,dist=camera.position.distanceTo(p);if(r.district&&(camera.position.y-p.y<350||dist<800))continue;if(dist>(r.district?14000:5000)||dist<90)continue;v.copy(p).add(new T.Vector3(0,r.height+8,0)).project(camera);const x=(v.x*.5+.5)*innerWidth,y=(-v.y*.5+.5)*innerHeight,w=Math.min(210,r.site.name.length*6+18);if(v.z>1||v.z<0||x<w/2||x>innerWidth-w/2||y<100||y>innerHeight-150||occupied.some(q=>Math.abs(x-q.x)<(w+q.w)/2+8&&Math.abs(y-q.y)<30))continue;occupied.push({x,y,w});el.hidden=false;el.style.left=x+'px';el.style.top=y+'px';el.style.opacity=dist>3000?.6:1;}}

 const canvas=renderer.domElement;let lastPointer=[0,0];canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;navigation?.stop(false);if(document.body.classList.contains('panel-open'))showPanel.map();if(mode==='orbit'||placement.active)return;drag=[e.clientX,e.clientY];lastPointer=drag;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(mode==='orbit'||placement.active)return;if(document.pointerLockElement===canvas){yaw-=e.movementX*.002;pitch=T.MathUtils.clamp(pitch-e.movementY*.002,-1.4,1.4)}else if(drag){yaw-=(e.clientX-drag[0])*.004;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag[1])*.004,-1.4,1.4);drag=[e.clientX,e.clientY]}});canvas.addEventListener('pointerup',e=>{if(e.button!==0)return;if(!placement.active&&mode!=='orbit'&&Math.hypot(e.clientX-lastPointer[0],e.clientY-lastPointer[1])<3&&e.pointerType==='mouse'&&!profile.mobile)canvas.requestPointerLock?.();drag=null});canvas.addEventListener('pointercancel',()=>drag=null);

 addEventListener('keydown',e=>{if(e.key==='Escape'){if(e.defaultPrevented||document.querySelector('dialog[open]'))return;if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){e.target.blur();return;}if(plotContext?.active)return;if(placement.active){placement.cancel();return;}if(navigation?.active){navigation.endJourney();return;}if(!flow.back())showPanel();return;}if(document.body.classList.contains('panel-open')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(['w','a','s','d','q','e','shift','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){keys.add(k);e.preventDefault()}if(k==='escape'){keys.clear();drag=null;document.exitPointerLock?.();}});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>{keys.clear();drag=null});document.addEventListener('visibilitychange',()=>keys.clear());

 for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{keys.add(b.dataset.key);b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key)}

 // Existing general buildings participate in walking collision, as do the new finished models.

 function blocked(x,z){if(heritage.loaded.has(heritage.key(x,z))&&heritage.blocked(x,z))return true;if(naturalWaterAt(x,z))return true;if(urban.blocked(x,z)||architecture.blocked(x,z)||botanical.blocked(x,z))return true;const tile=city.loaded.get(city.key(x,z))?.meta;if(!tile)return false;for(let i=0;i<tile.boxes.length;i++){const box=tile.boxes[i],fit=tile.modelPlacements?.[i];if(fit===null)continue;const bx=tile.x+(fit?.[0]??box[0]),bz=tile.z+(fit?.[1]??box[2]);if(city.omitBuilding('',i,bx,bz))continue;const a=fit?.[4]||0,c=Math.cos(a),s=Math.sin(a),dx=x-bx,dz=z-bz;if(Math.abs(dx*c-dz*s)<(fit?.[2]??box[3])/2+.35&&Math.abs(dx*s+dz*c)<(fit?.[3]??box[5])/2+.35)return true}return false}

 function updateWalking(dt){camera.rotation.set(pitch,yaw,0,'YXZ');let forward=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown')),right=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),norm=Math.max(1,Math.hypot(forward,right)),speed=(mode==='walk'?3.3:65)*(keys.has('shift')?2.5:1),dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*right)*speed*dt/norm,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*right)*speed*dt/norm;

  if(mode==='fly'){camera.position.x+=dx;camera.position.z+=dz;camera.position.y=Math.max(ground(camera.position.x,camera.position.z)+1.7,camera.position.y+(Number(keys.has('e'))-Number(keys.has('q')))*speed*dt);return}

  // Small swept steps prevent passing through a wall at high speed.

  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22));for(let i=0;i<steps;i++){if(!blocked(camera.position.x+dx/steps,camera.position.z))camera.position.x+=dx/steps;if(!blocked(camera.position.x,camera.position.z+dz/steps))camera.position.z+=dz/steps;}const y=ground(camera.position.x,camera.position.z)+1.72;camera.position.y=T.MathUtils.lerp(camera.position.y,y,Math.min(1,dt*18));}

 function viewBounds(){const focus=mode==='orbit'?controls.target:camera.position,range=mode==='orbit'?Math.min(12000,camera.position.distanceTo(controls.target)*2):2000;city.viewBounds=[focus.x-range,focus.z-range,focus.x+range,focus.z+range];city.viewKey=city.viewBounds.map(v=>Math.round(v/100)).join(':');city.pixelsPerMetre=0;city.overview=range>9000;city.modelDetailRange=mode==='walk'?250:500;return focus;}

 function shadows(focus){if(!dirtyShadows&&focus.distanceToSquared(sunFocus)<2500)return;sunFocus.copy(focus);const a=(day-6)/14*PI;sun.position.set(focus.x-550*Math.cos(a),focus.y+Math.max(40,Math.sin(a)*700),focus.z-300);sun.target.position.copy(focus);sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;dirtyShadows=false;}

 const placement=installWalkPlacement({T,scene,camera,canvas,city,controls,ground,blocked:(x,z)=>blocked(x,z)||urban.waterAt(x,z)||naturalWater(x,z),onPrepare(){showPanel();if(mode!=='orbit')setMode('orbit');},onLand(x,z){showGallery(false);setMode('walk',[x,z]);}});
 function naturalWater(x,z){const tile=city.loaded.get(city.key(x,z))?.meta;if(!tile)return true;const ix=Math.floor((x-tile.x)/city.manifest.step),iz=Math.floor((z-tile.z)/city.manifest.step);return naturalWaterAt(x,z)||tile.cover?.[iz]?.[ix]===12;}
 const landingQuery=new URLSearchParams(location.search),landingOrbit=!landingQuery.has('mode')&&!landingQuery.has('district')&&(landingQuery.get('view')==='masterplan'||!landingQuery.has('site')),orbitOffset=new T.Vector3(),orbitUp=new T.Vector3(0,1,0);
 const query=new URLSearchParams(location.search),requested=groups.find(r=>r.site.id===query.get('site')&&developmentFilter.allows(r))||selected,cityFallback=requested.unlocated&&query.get('view')!=='model',initial=cityFallback?assemblyModel:requested;focus(initial,true);$('#projects').hidden=true;

 if(cityFallback||query.get('view')==='masterplan'||(!query.has('mode')&&!query.has('site')&&!query.has('district')))masterplan();
 else if((walkUI&&query.get('mode')==='walk')||query.get('mode')==='fly')setMode(query.get('mode'));

 let plotToolsPromise=null,resolveReportReady;const plotReportReady=new Promise(resolve=>{resolveReportReady=resolve;});
 function capturePlotImage(plot){
  const points=plot.rings.flat(),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),x=plot.point[0],z=plot.point[1],y=city.ground(x,z)||0,span=Math.max(170,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))*1.7;
  const shot=new T.PerspectiveCamera(50,1.6,1,28000);shot.position.set(x+span*.7,y+span*.9,z+span);shot.lookAt(x,y,z);const target=new T.WebGLRenderTarget(800,500);target.texture.colorSpace=T.SRGBColorSpace;const previous=renderer.getRenderTarget(),infill=urban.infillVisible,visible=architecture.models.map(r=>r.group.visible);const outline=new T.Group();for(const ring of plot.rings){const line=new T.Line(new T.BufferGeometry().setFromPoints(ring.map(([px,pz])=>new T.Vector3(px,(city.ground(px,pz)||0)+2,pz))),new T.LineBasicMaterial({color:0xffd875,depthTest:false,depthWrite:false}));line.renderOrder=120;outline.add(line);}scene.add(outline);
  try{urban.setInfillVisible(false);for(const r of architecture.models)r.group.visible=!r.unlocated&&r.site.kind!=='district-amenity'&&Math.hypot(r.group.position.x-x,r.group.position.z-z)<16000;renderer.setRenderTarget(target);renderer.render(scene,shot);const pixels=new Uint8Array(800*500*4);renderer.readRenderTargetPixels(target,0,0,800,500,pixels);const image=document.createElement('canvas');image.width=800;image.height=500;const ctx=image.getContext('2d'),data=ctx.createImageData(800,500);for(let row=0;row<500;row++)data.data.set(pixels.subarray((499-row)*3200,(500-row)*3200),row*3200);ctx.putImageData(data,0,0);return image.toDataURL('image/jpeg',.86);}catch{return null;}finally{scene.remove(outline);outline.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});renderer.setRenderTarget(previous);target.dispose();urban.setInfillVisible(infill);architecture.models.forEach((r,i)=>r.group.visible=visible[i]);}
 }

 function ensurePlotTools(){return plotToolsPromise??=import('./plot-tools.js').then(({installPlotTools})=>installPlotTools({groups,showPanel,openExplorer:value=>navigation.openExplorer(value),focusProject:record=>details(record),routeBetween:(from,to)=>navigation.routeBetween(from,to),setOverlay:value=>navigation.setToolsOverlay(value),loadGzip:unzip,mapData:urbanData,capturePlot:capturePlotImage,getReportReady:()=>plotReportReady})).catch(e=>{plotToolsPromise=null;console.warn('Plot tools unavailable',e);throw e;});}
  const openPlotTools=tab=>ensurePlotTools().then(t=>t.open(tab)).catch(()=>{const parent=document.querySelector('.panel:not([hidden])');if(parent){let status=parent.querySelector('.plot-open-error');if(!status){status=document.createElement('p');status.className='plot-open-error';status.setAttribute('role','status');parent.append(status);}status.textContent='Plot tools could not load. Try again.';}});
 $('#open-find-plots').onclick=()=>openPlotTools('find');$('#open-saved-plots').onclick=()=>openPlotTools('saved');$('#open-plot-tools').onclick=()=>openPlotTools('find');
 navigation=installNavigation({scene,camera,controls,city,groups,showPanel,districts:data.districts,focusPlace:record=>focus(record,true),prepare(){setMode('orbit');showGallery(false);},loadJSON:json,loadGzip:unzip,mapData:urbanData,getTransport:()=>transport,isPlaceVisible:r=>['district','area'].includes(r.site.kind)||developmentFilter.allows(r),pickIn3D:(callback,cancelled)=>plotContext.start(callback,cancelled),onExplore:endpoint=>{if(endpoint?.rings||plotToolsPromise)ensurePlotTools().then(t=>t.select(endpoint));},carriageways:()=>unzip('./data/navigation-pavement.json.gz').then(data=>data.surfaces)});$('#route-to-project').onclick=()=>navigation.openTo(selected);plotContext=installPlotContext({T,canvas,camera,city,onInspect:point=>navigation.inspectPoint(point),enabled:()=>!gallery&&!placement.active});
 zoning=installZoneLayer({scene,city,data:urbanData,onChange:value=>{navigation.setZones(value);if(gallery)zoning.root.visible=false;}});
 installFeedback({showPanel,getContext:()=>({url:location.href,view:[camera.position.x,camera.position.y,camera.position.z].map(n=>Math.round(n)),mobile:profile.mobile}),stop:()=>navigation.stop(false)});
 cityGuide=installCityGuide({presentationViews:presentationViews.filter(v=>walkUI||!v.walk),onView(view){showPanel.map();if(view.overview){masterplan();return}if(view.district){cityGuide.openDistrict(view.district);return}const record=architecture.models.find(r=>r.site.id===view.site);if(!record)return;focus(record);if(view.walk){setMode('walk');return}const p=record.group.position;tween={at:performance.now(),from:camera.position.clone(),to:p.clone().add(new T.Vector3(...view.offset)),fromTarget:controls.target.clone(),toTarget:p.clone().add(new T.Vector3(...view.target))};},districtViews:urbanData.layout.districtViews,initialDistrict:query.get('district'),themeVenues,details,data,groups,camera,controls,city,showPanel,focus,masterplan,getMode:()=>mode,setMode});
 cityGuide.setFilter(developmentFilter.allows);navigation.refreshPlaces();
 function setConfirmedBuildings(confirmed){
  $('#confirmed-buildings-toggle').checked=confirmed;
  if(developmentFilter.confirmedOnly===confirmed)return;
  developmentFilter.set(confirmed);
  if(!developmentFilter.allows(selected)){
   selected=assemblyModel;
   if(gallery)masterplan();
   if(!$('#building-info').hidden)showPanel();
  }
  listProjects();cityGuide.setFilter(developmentFilter.allows);navigation.refreshPlaces();
  updateProjectNavigation(selected);labels();dirtyShadows=true;
 }
 $('#confirmed-buildings-toggle').onchange=e=>{
  setConfirmedBuildings(e.target.checked);
  const url=new URL(location.href);
  url.searchParams.set('development',developmentFilter.confirmedOnly?'confirmed':'all');
  history.replaceState(null,'',url);
 };
 mobilePanels=installMobilePanels(panelIds);if(new URLSearchParams(location.search).has('plots'))ensurePlotTools();phase('controls-and-ui');const roadDetails=buildRoadDetails(scene,city,m,roadDefinitions,{...profile,preparedGeometry:await unpackRoadGeometry(roadGeometryBytes)});phase('road-geometry');
 const initialFocus=viewBounds();heritage.update(initialFocus.x,initialFocus.z);urban.update(camera);existing.update({position:initialFocus},performance.now());roadDetails.update(camera,day,initialFocus);landscape.update(camera,time,false,quality);botanical.update(camera,time,quality);street.update(time,camera);atmosphere.update(camera,day);skyLife?.update(0,camera,day);
 for(const record of architecture.models)if(!record.unlocated)record.group.visible=!gallery&&developmentFilter.allows(record)&&Math.hypot(camera.position.x-record.group.position.x,camera.position.z-record.group.position.z)<16000;
 if(profile.mobile){const fine=camera.position.distanceTo(assemblyModel.group.position)<350;assemblyModel.ribGroup.visible=fine;assemblyModel.roof.material.userData.ribPattern.value=fine?0:1;}
 phase('initial-view');renderer.domElement.dataset.parallelShaders=String(renderer.extensions.has('KHR_parallel_shader_compile'));
 scene.updateMatrixWorld(true);camera.updateMatrixWorld();const startupFrustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),startupMeshes=new T.Group();scene.traverseVisible(o=>{if(!o.isMesh||!startupFrustum.intersectsObject(o))return;const materials=Array.isArray(o.material)?[...new Set(o.geometry.groups.map(g=>o.material[g.materialIndex]).filter(m=>m?.visible))]:o.material;const mesh=new T.Mesh(o.geometry,materials);if(o.isInstancedMesh){mesh.isInstancedMesh=true;mesh.instanceMatrix=o.instanceMatrix;mesh.instanceColor=o.instanceColor;}startupMeshes.add(mesh);});await renderer.compileAsync(startupMeshes,camera,scene);phase('shader-compilation');
 requestAnimationFrame(()=>{unzip('./data/transport-inventory.json.gz').then(data=>{transport=makeTransportNetwork(data);street.setTransport(transport);transportScenery=installTransportGuide({transport,scene,city,camera,controls,showPanel,setMode,mobile:profile.mobile});canvas.dataset.transportReady='true';}).catch(error=>console.warn('Transport details unavailable',error));});
 let lastFrame=0,lastShadowAnimation=0,lastList=0;const lastGroundFocus=new T.Vector3();function frame(now){requestAnimationFrame(frame);if(profile.frameInterval&&now-lastFrame<profile.frameInterval)return;lastFrame=now;const frameStart=performance.now();let dt=Math.min((now-last)/1000,.04);last=now;if(document.hidden||navigation?.mapActive||!$('#feedback').hidden||document.getElementById('transport-plan')?.open)return;time+=dt;

  const orbitActive=landingOrbit&&!landingOrbitStopped;canvas.dataset.landingOrbit=orbitActive?'active':landingOrbit?'stopped':'off';
  if(orbitActive&&canvas.dataset.cityVisibleMs&&mode==='orbit'&&!tween&&!navigation.active&&!document.body.classList.contains('tour-running')){orbitOffset.copy(camera.position).sub(controls.target).applyAxisAngle(orbitUp,-dt*.012);camera.position.copy(controls.target).add(orbitOffset);}
  m.water.userData.time.value=time;if(tween){const t=Math.min(1,(now-tween.at)/1100),f=t*t*(3-2*t);camera.position.lerpVectors(tween.from,tween.to,f);controls.target.lerpVectors(tween.fromTarget,tween.toTarget,f);controls.update();if(t===1)tween=null;}else if(!navigation.active){if(mode==='orbit')controls.update();else updateWalking(dt);}navigation.update(dt);const near=mode==='walk'?.15:mode==='orbit'&&!navigation.active?Math.max(2,Math.min(250,camera.position.distanceTo(controls.target)/80)):2;if(Math.abs(camera.near-near)>Math.max(.01,near*.02)){camera.near=near;camera.updateProjectionMatrix();}

  if(transportScenery){transportScenery.root.visible=!gallery;transportScenery.update(camera,now);}const focusPoint=viewBounds();heritage.update(focusPoint.x,focusPoint.z);if(profile.mobile){const fine=camera.position.distanceTo(assemblyModel.group.position)<350;assemblyModel.ribGroup.visible=fine;assemblyModel.roof.material.userData.ribPattern.value=fine?0:1;}roadDetails.root.visible=!gallery;roadDetails.update(camera,day,focusPoint);urban.update(camera);if(!gallery)existing.update({position:focusPoint},now);for(const r of architecture.models)if(!r.unlocated)r.group.visible=!gallery&&developmentFilter.allows(r)&&Math.hypot(camera.position.x-r.group.position.x,camera.position.z-r.group.position.z)<16000;

  if(treesEnabled&&!gallery){landscape.update(camera,time,mode==='walk',quality);if(botanical.update(camera,time,quality))dirtyShadows=true;}streetscape.update?.(time);const cars=trafficEnabled&&!gallery?street.update(time,camera):0;shadows(focusPoint);if(trafficEnabled&&mode==='walk'&&now-lastShadowAnimation>120){renderer.shadowMap.needsUpdate=true;lastShadowAnimation=now;}if(now-lastList>140){lastList=now;labels();}atmosphere.update(camera,day);const skyCounts=skyLife?.update(dt,camera,day)||{birds:0,kites:0,aircraft:0};scene.fog.density=.00015*Math.min(1,1800/Math.max(1800,camera.position.y-(city.ground(camera.position.x,camera.position.z)||0)));const renderStart=performance.now();renderer.render(scene,camera);if(!canvas.dataset.firstCityFrameMs){phase('first-update-and-gpu-upload');Object.assign(canvas.dataset,{renderPixelRatio:renderer.getPixelRatio().toFixed(2),firstCityFrameMs:String(Math.round(performance.now())),startupPhases:JSON.stringify(startupPhases),moduleReadyMs:String(Math.round(startupAt))});requestAnimationFrame(()=>{$('#loading')?.remove();resolveReportReady?.();canvas.dataset.cityVisibleMs=String(Math.round(performance.now()));requestAnimationFrame(()=>{if('requestIdleCallback'in window)requestIdleCallback(buildSecondaryScenery,{timeout:1500});else setTimeout(buildSecondaryScenery,0);});});}renderer.domElement.dataset.cpuUpdate=(renderStart-frameStart).toFixed(1);renderer.domElement.dataset.cpuRender=(performance.now()-renderStart).toFixed(1);frameCount++;

  if(now-lastStats>1000){const fps=Math.round(frameCount*1000/(now-lastStats));lastStats=now;frameCount=0;$('#fps').textContent=fps+' fps';const lat=16.511-camera.position.z/110540,lon=80.607+camera.position.x/(111320*Math.cos(16.511*PI/180));$('#location').textContent=gallery?'Building view':lat.toFixed(4)+'° N  '+lon.toFixed(4)+'° E';Object.assign(canvas.dataset,{skyActivity:String(skyEnabled),skyBirds:String(skyCounts.birds),skyKites:String(skyCounts.kites),skyAircraft:String(skyCounts.aircraft),mode,profile:profile.mobile?'mobile':'desktop',completedBuildings:String(architecture.buildingCount),confirmedOnly:String(developmentFilter.confirmedOnly),visibleProjects:String(groups.filter(developmentFilter.allows).length),illustrativeBuildings:String(developmentFilter.confirmedOnly?0:urban.buildingCount),projects:String(groups.length),plannedBuildings:String(urban.buildingCount),plannedBlocks:String(urban.blocks.length),trees:String(landscape.treeCount),cars:String(cars),drawCalls:String(renderer.info.render.calls),triangles:String(renderer.info.render.triangles),fps:String(fps),cameraE:camera.position.x.toFixed(2),cameraS:camera.position.z.toFixed(2),cameraY:camera.position.y.toFixed(2),selection:selected.site.id,quality,treeDesigns:String(botanical.speciesCount||4),buses:String(street.busCount)});}

 }requestAnimationFrame(frame);

 addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(renderPixelRatio(profile,innerWidth,innerHeight,devicePixelRatio,quality));renderer.setSize(innerWidth,innerHeight)});

 installJoyride({flow,navigation,ensurePlotTools,setConfirmedBuildings,restoreView:snapshot=>{
  if(snapshot.panel==='building-info')details(snapshot.selected);
  focus(snapshot.selected,true);setMode(snapshot.mode);camera.far=snapshot.far;camera.updateProjectionMatrix();controls.maxDistance=snapshot.maxDistance;camera.position.copy(snapshot.position);controls.target.copy(snapshot.target);camera.quaternion.copy(snapshot.rotation);const restored=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');yaw=restored.y;pitch=restored.x;if(snapshot.mode==='orbit')controls.update();history.replaceState(null,'',snapshot.url);},showPanel,details,assemblyModel,setMode,masterplan,camera,controls,getSelected:()=>selected,getMode:()=>mode});
 // Reveal only after a city frame has been submitted, rather than fading over shader compilation.

 canvas.dataset.startupMs=String(Math.round(performance.now()-startupAt));
 window.amaravatiCompleted={themeVenues,placement,scene,city,camera,controls,architecture,urban,landscape,street,groups,renderer,get mode(){return mode},select:id=>{const r=groups.find(r=>r.site.id===id);if(r)details(r)},get selected(){return selected}};

}

