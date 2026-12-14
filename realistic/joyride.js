export function installJoyride({flow,navigation,ensurePlotTools,setConfirmedBuildings,showPanel,details,assemblyModel,setMode,masterplan,camera,controls,getSelected,getMode,restoreView}){
 const $=s=>document.querySelector(s),body=document.body;
 const root=document.createElement('div');
 root.id='joyride';root.hidden=true;
 root.innerHTML=`
  <div class="tour-spotlight" aria-hidden="true"></div>
  <section class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-description">
   <div class="tour-heading"><select id="tour-section" aria-label="Jump to a chapter"></select><span id="tour-progress"></span><button id="tour-close" aria-label="Close guided tour">×</button></div>
   <div class="tour-track"><div></div></div>
   <div aria-live="polite" aria-atomic="true"><h2 id="tour-title"></h2><p id="tour-description"></p></div>
   <div class="tour-actions"><button id="tour-back">Back</button><button id="tour-action" hidden></button><button id="tour-next" class="primary">Next</button></div>
  </section>`;
 body.append(root);
 const card=$('.tour-card'),spot=$('.tour-spotlight'),chapter=$('#tour-section'),next=$('#tour-next'),action=$('#tour-action');
 const steps=[],mobile=()=>matchMedia('(max-width:960px),(max-width:1100px) and (pointer:coarse),(max-width:1100px) and (max-height:600px)').matches;
 let index=0,session=null,revision=0,target=null,frame=null,dialog=null,queued=0;
 const panel=id=>{showPanel(id);$('#'+id).scrollTop=0;};
 const menu=()=>{dialog=$('#all-tools');dialog?.show();};
 const layers=()=>{
  dialog=$('#display');
  if(!dialog)return panel('environment');
  for(const input of dialog.querySelectorAll('[data-from]'))input.checked=$('#'+input.dataset.from).checked;
  dialog.show();
 };
 function zone(value){const el=$('#zones-toggle');if(el.checked!==value)el.click();}
 function canopy(value){const el=$('#cutaway');if((el.getAttribute('aria-pressed')==='true')!==value)el.click();}
 function group(name){chapter.add(new Option(name,steps.length));}
 function add(selector,title,desc,prepare,withPlots=false){
  steps.push({selector,title,desc,prepare,withPlots,section:chapter.options[chapter.length-1].value});
 }
 function plot(...args){add(...args,true);}
 function extra(label,fn){action.textContent=label;action.hidden=false;action.onclick=fn;}
 const project=()=>details(assemblyModel);
 const guide=()=>panel('city-guide');
 const settings=()=>panel('environment');
 const address=({plots,nav,point})=>{nav.address(point);plots.address(point);};
 const route=async({nav,point,plots,valid},mode)=>{
  const ok=await nav.directions(point,plots.to.record,mode==='inputs');
  if(!valid()||mode==='inputs')return;
  if(!ok)throw Error('Route unavailable');
  if(mode==='steps')$('#route-directions').open=true;
  if(mode==='drive'||mode==='fly'){
   $(mode==='drive'?'#route-car':'#route-aerial').click();
   $('#journey-pause').click();const slider=$('#journey-progress');slider.value=25;slider.dispatchEvent(new Event('input'));
  }
 };
 async function comparison({plots,valid},mode){
  await plots.distances();if(!valid())return;
  plots.compare();
  if(mode==='distance')$('#compare-destination').closest('details').open=true;
  else $('#plot-workspace-content details:last-child').open=true;
  if(mode==='map'){const rows=await plots.load();if(valid()){showPanel.map();navigation.setToolsOverlay({plots:rows,focus:true});}}
  if(mode==='share')$('.tour-actions').before(plots.share());
  if(mode==='report'){
   frame=document.createElement('iframe');frame.title='Sample plot comparison report';frame.id='tour-report';
   frame.tourReport=plots.report();frame.src=new URL('../plot-report.html#tour',import.meta.url).href;
   root.prepend(frame);
  }
 }
 group('Map basics');
 add('.ap-head [data-do="home"],#home','Government core','Home returns to the opening view and clears directions.');
 add('.service-grid','Map services',()=>mobile()?'Drag to orbit. Pinch to zoom and use two fingers to pan. Collapse Map services for more space.':'Drag to orbit, scroll to zoom and right-drag to pan. Minimise Map services for more space.');
 add('#all-tools [data-do="fly"]','Explore or fly','Menu switches between the orbit view and free flight. Exit returns to Explore.',menu);
 add(()=>mobile()?'#walk-controls':'#world','Free flight',()=>mobile()?'Use the arrows to move, Rise and Lower for altitude, and drag to look around.':'Move with WASD, change altitude with Q and E, and hold Shift to speed up. Drag to look around.',()=>setMode('fly'));
 group('Address Explorer');
 add('[data-do="search"]','Address Explorer',()=>mobile()?'Search a place or plot code. You can also press and hold a plot on the map.':'Search a place or plot code. You can also right-click a plot on the map.');
 plot('#explorer-form','Find a plot','Address Explorer hides generic buildings. Pick another spot with the pin. Home restores the full city.',address);
 plot('.gis-toolbar','Check the boundary','Switch to 2D for plot outlines. Fit centres the selection. Choose 3D to return to the city.',ctx=>{address(ctx);$('#explorer-2d').click();});
 plot('.plot-facts svg','Plot facts','Open the boundary plan for measurements, land use, surroundings and CRDA documents.',ctx=>{address(ctx);$('.plot-facts').open=true;});
 plot('.nearby-projects .plot-card, #plot-investor-details details:last-child summary','Nearby development','See travel times to nearby projects. View opens a building and Directions starts a route from this plot.',ctx=>{address(ctx);$('#plot-investor-details details:last-child').open=true;});
 plot('#plot-investor-details>.plot-actions','Keep or share a plot','Save plot adds it to this device. Compare starts a shortlist. Share / PDF offers a link or a single-plot report.',async ctx=>{address(ctx);await Promise.resolve();const more=$('.exports');if(more)more.open=true;});
 group('Find & save plots');
 plot('#find-plots-form .plot-fields','Find plots','This search covers 250–500 sq yd. Narrow it by village and mapped use.',ctx=>ctx.plots.find());
 plot('#find-plots-form details .plot-fields','Filter by access','Filter by road width, facing or corner. Pair a destination with a distance to search within reach.',async ctx=>{await ctx.plots.find();if(ctx.valid()){const form=$('#find-plots-form');if(form.querySelector('details'))form.querySelector('details').open=true;form.elements.facing.value='E';form.elements.minRoad.value=12;}});
 plot('#plot-search-results article','Search results','View a match, save it or add it to a comparison. Clear highlights removes the outlines.',async ctx=>{await ctx.plots.find();if(ctx.valid())await $('#find-plots-form').onsubmit({preventDefault(){}});});
 plot('#plot-workspace-content .plot-card','Saved plots','Keep asking prices and private notes on this device. Tick plots to compare, share or print together.',ctx=>ctx.plots.saved());
 group('Compare plots');
 plot('.compare-add-form','Add a second plot','Choose Compare on a plot, then enter another code or pick a saved plot. Compare up to four.',ctx=>ctx.plots.compare(true));
 plot('.plot-comparison table','Side by side','Compare area, dimensions, zoning and road access. Select a code to inspect it or × to remove it.',ctx=>ctx.plots.compare());
 plot('.compare-road-results','One destination','Distances shows the road distance and estimated time from each plot to the Quantum Computing Centre.',ctx=>comparison(ctx,'distance'));
 plot('#flow-map-return','Show on map','More → Show on map frames both plots. Back to comparison returns to the table.',ctx=>comparison(ctx,'map'));
 group('Reports & sharing');
 plot('#plot-workspace-content details:last-child .plot-actions','Generate a report','In Compare, open More → Report / PDF. Next shows the report for these two plots.',ctx=>comparison(ctx,'more'));
 plot('#tour-report','Your sample report','Scroll past the comparison for GPS, satellite, boundary, 3D and route views. Print / Save PDF exports it. Explore these plots returns to the map.',ctx=>comparison(ctx,'report'));
 plot('#plot-workspace-content details:last-child .plot-actions','Share a report','Share includes both plots and the destination. Notes and prices stay private.',ctx=>comparison(ctx,'share'));
 group('Directions');
 plot('.route-inputs','From plot to project','Directions from here fills the start. Search or pin either end, swap with the arrows, then choose Find route.',ctx=>route(ctx,'inputs'));
 plot('#route-result','Follow the route','Overview fits the whole route. Switch between 2D and 3D or choose Fly or Drive. Reset clears both ends.',ctx=>route(ctx,'result'));
 plot('#route-directions','Turn by turn','Steps lists turns and distances. Plot details shows the selected parcel at each end.',ctx=>route(ctx,'steps'));
 plot('#journey-controls','Fly along the route','Fly follows the route from above at 2×. Drag the progress bar to jump to any junction.',ctx=>route(ctx,'fly'));
 plot('#journey-controls','Drive the route','Drive starts at 8×. Change speed, pause or replay. Stop returns to Directions.',ctx=>route(ctx,'drive'));
 group('Projects & models');
 add('#project-search','Find a project','Search by name or browse the categories. Map labels open the same building details.',()=>{panel('projects');const e=$('#project-search');e.value='Assembly';e.dispatchEvent(new Event('input'));});
 add('#confirmed-buildings-toggle','Confirmed buildings','Hide generic buildings to see open plots around confirmed projects.',()=>{const e=$('#project-search');e.value='';e.dispatchEvent(new Event('input'));panel('projects');});
 add('.project-pagination','Building details','View frames the model. Directions sets a destination. Browse with Previous and Next.',project);
 add('#cutaway','Inside the Assembly','Reveal interior lifts the canopy. Restore canopy returns to the exterior.',()=>{project();canopy(true);});
 add(()=>mobile()?'#all-tools [data-do="book"]':'.ap-nav [data-do="book"]','Model library','Search by name or filter by type and With references. Open a model to rotate, zoom, reset or browse designs. View in city shows the neighbourhood.',()=>{if(mobile())menu();extra('Open library',()=>window.open(new URL('../model-library.html',import.meta.url),'_blank','noopener'));});
 group('City guide & roads');
 add('.presentation-views','Featured views','City guide opens curated views of the capital and its landmarks.',guide);
 add('.district-card','Nine theme cities','Choose a district for its overview or a destination for a closer look.',guide);
 add('.transport-options','Roads & transit','Choose a corridor, highlight reserved bus lanes or open the MRT masterplan.',()=>{guide();const el=$('.transport-guide');if(el)el.open=true;});
 plot('#plot-workspace-content select','Road status','Roads filters documented corridors by opening status. View corridor highlights its alignment.',ctx=>ctx.plots.roads());
 add('.guide-documents','Planning & investment','Open the master plans, city presentation and university investment prospectus.',guide);
 group('Layers & settings');
 add('#display','Map layers','Switch zones, building labels, traffic, people, trees and sky activity on or off.',layers);
 add('#zone-legend','Land use','Filter to one zone or open Legend for the colour key. Close Zones to return to the normal map.',()=>zone(true));
 add('#time','Light & time','In Settings, choose a lighting preset or move the slider from morning to evening.',settings);
 add('#city-textures','Textures & graphics','Choose a surface style and graphics quality. Battery saver reduces the load on phones. Credits lists the sources.',settings);
 add('#feedback-form','Send feedback','Choose a topic and describe the issue or idea. Include map view attaches your current location in the city.',()=>panel('feedback'));
 add('#all-tools .related','Beyond the city','Open Isometric Amaravati from Menu. The name below the logo links to the creator’s website.',menu);
 add('.ap-head [data-do="tour"],#start-tour','Explore at your pace','Restart from Guided tour and jump to any chapter. Finish returns to your previous view.');
 const visible=el=>el?.getClientRects().length;
 function position(){
  if(root.hidden)return;
  const w=innerWidth,h=innerHeight,land=w>h&&h<=600,wide=w>=840||land;
  const safe=parseFloat(getComputedStyle(body).getPropertyValue('--top'))||0;
  const raw=visible(target)?target.getBoundingClientRect():null;
  const host=target?.closest('.panel,dialog,.service,#journey-controls,#zone-legend');
  const box=host?.getBoundingClientRect()||raw;
  const leftEdge=Math.max(10,parseFloat(getComputedStyle(body).getPropertyValue('--left'))||0);
  let width=Math.min(352,w-2*leftEdge);
  if(land)width=Math.min(width,Math.max(238,w*.46));
  card.style.width=width+'px';
  const height=card.offsetHeight;
  let left=leftEdge,top=h-height-18;
  if(frame){
   if(wide){left=w-width-leftEdge;top=(h-height)/2;}
   else{left=(w-width)/2;top=h-height-16;}
   Object.assign(frame.style,{left:leftEdge+'px',top:(safe+10)+'px',width:(wide?left-leftEdge-10:w-2*leftEdge)+'px',height:(wide?h-safe-22:top-safe-22)+'px'});
   spot.hidden=true;
  }else{
   spot.hidden=!raw||target.id==='world';
   if(raw){
    const head=host?.querySelector('.panel-head,.navigation-head,.row');
    const x=Math.max(5,raw.left,box.left),y=Math.max(5,raw.top,box.top,head&&!head.contains(target)&&target!==host?head.getBoundingClientRect().bottom:0);
    const right=Math.min(w-5,raw.right,box.right),bottom=Math.min(h-5,raw.bottom,box.bottom);
    if(bottom<=y||right<=x)spot.hidden=true;
    Object.assign(spot.style,{left:x-4+'px',top:y-4+'px',width:right-x+8+'px',height:bottom-y+8+'px'});
   }
   if(!wide)left=(w-width)/2;
   if(box&&target.id!=='world'){
    if(box.left>width+leftEdge+12&&wide){top=land?(h-height)/2:Math.min(h-height-18,Math.max(98,box.top));}
    else if(box.right+width+24<w&&wide){left=w-width-leftEdge;top=land?(h-height)/2:Math.min(h-height-18,Math.max(98,box.top));}
    else if(!wide&&box.top>height+100)top=Math.max(safe+8,($('.ap-head')?.getBoundingClientRect().bottom||0)+8);
    else if(box.top>height+16)top=box.top-height-12;
    else if(box.bottom+height+24<h)top=box.bottom+12;
    else if(raw.top>height+20)top=raw.top-height-12;
    else top=h-height-12;
   }
  }
  card.style.left=left+'px';card.style.top=Math.max(safe+6,Math.min(top,h-height-10))+'px';
 }
 function schedule(){
  cancelAnimationFrame(queued);
  if(!session)return;
  queued=requestAnimationFrame(position);
 }
 function reveal(){
  if(!target){position();return;}
  const host=target.closest('.panel,dialog');
  if(host&&host!==target){
   target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   const header=host.querySelector('.panel-head,.navigation-head,.row');
   if(header&&!header.contains(target)){
    const delta=target.getBoundingClientRect().top-header.getBoundingClientRect().bottom;
    if(delta<6)host.scrollTop+=delta-6;
   }
  }
  position();schedule();
 }
 const resize=new ResizeObserver(schedule);
 function reset(){
  resize.disconnect();target=null;spot.hidden=true;
  dialog?.close();dialog=null;frame?.remove();frame=null;
  session.plots?.clear();session.nav.clear();
  $('#route-directions').open=false;$('#plot-details').open=false;
  showPanel();canopy(false);masterplan();zone(false);
  card.querySelector('.plot-share')?.remove();action.hidden=true;action.onclick=null;card.scrollTop=0;
 }
 async function draw(){
  const token=++revision,valid=()=>revision===token,step=steps[index];
  reset();setConfirmedBuildings(step.withPlots||session.snapshot.confirmed);chapter.value=step.section;
  $('#tour-title').textContent=step.title;$('#tour-description').textContent=typeof step.desc==='function'?step.desc():step.desc;
  $('#tour-progress').textContent=(index+1)+' / '+steps.length;
  $('.tour-track div').style.width=((index+1)/steps.length*100)+'%';
  $('#tour-back').disabled=index===0;next.textContent=index===steps.length-1?'Finish':'Next';
  next.focus({preventScroll:true});position();
  card.setAttribute('aria-busy','true');
  try{
   const ctx={valid,nav:session.nav};
   if(step.withPlots){
    const tools=await ensurePlotTools();if(!valid())return;
    const plots=session.plots??=tools.beginTour();ctx.plots=plots;
    const [row]=await plots.load();if(!valid())return;
    ctx.point={...row,name:row.code};
   }
   await step.prepare?.(ctx);
   if(!valid())return;
   if(!root.contains(document.activeElement))next.focus({preventScroll:true});
   const selector=typeof step.selector==='function'?step.selector():step.selector;
   target=[...document.querySelectorAll(selector)].find(visible);
   if(!target)target=$('.panel:not([hidden])')||$('#world');
   if(target){resize.observe(target);const panel=target.closest('.panel,dialog');if(panel)resize.observe(panel);}
   resize.observe(card);reveal();
  }catch(error){
   if(!valid())return;
   target=null;spot.hidden=true;
   console.warn('Guided tour',step.title,error);
   $('#tour-description').textContent='The example couldn’t load. Retry or continue to the next step.';
   extra('Retry',draw);position();
  }finally{if(valid())card.setAttribute('aria-busy','false');}
 }
 function start(){
  if(session)return;
  const service=$('.service'),restore=$('#restore-start');
  const snapshot={selected:getSelected(),mode:getMode(),panel:flow.current,position:camera.position.clone(),target:controls.target.clone(),rotation:camera.quaternion.clone(),url:location.href,far:camera.far,maxDistance:controls.maxDistance,
   confirmed:$('#confirmed-buildings-toggle').checked,map2D:navigation.mapActive,mapView:navigation.mapView,zones:$('#zones-toggle').checked,cutaway:$('#cutaway').getAttribute('aria-pressed')==='true',
   service:service?.hidden,restore:restore?.hidden,query:$('#project-search').value,transit:$('.transport-guide')?.open};
  const resume=flow.suspend(),focus=document.activeElement;
  navigation.stop();const nav=navigation.beginTour();
  session={snapshot,resume,focus,nav};
  if(service){service.hidden=false;restore.hidden=true;}
  root.hidden=false;body.classList.add('tour-running');index=0;draw();
 }
 function close(){
  if(!session)return;
  ++revision;reset();const {snapshot:s,resume,focus,nav,plots}=session;session=null;
  root.hidden=true;body.classList.remove('tour-running');
  const search=$('#project-search');search.value=s.query;search.dispatchEvent(new Event('input'));
  if($('.transport-guide'))$('.transport-guide').open=!!s.transit;
  if($('.service')){$('.service').hidden=s.service;$('#restore-start').hidden=s.restore;}
  plots?.close();nav.close();setConfirmedBuildings(s.confirmed);zone(s.zones);canopy(s.cutaway);
  restoreView(s);resume();navigation.restorePanel(s.panel,s.map2D,s.mapView);
  (visible(focus)&&focus!==body?focus:$('.ap-head [data-do="tour"]'))?.focus({preventScroll:true});
 }
 $('#start-tour').onclick=start;$('#restart-tour')?.addEventListener('click',start);
 $('#tour-close').onclick=close;chapter.onchange=()=>{index=Number(chapter.value);draw();};
 $('#tour-back').onclick=()=>{if(index>0){index--;draw();}};
 next.onclick=()=>{if(index===steps.length-1)close();else{index++;draw();}};
 document.addEventListener('keydown',e=>{
  if(!session)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return;}
  if(e.key==='Tab'){
   const list=[...root.querySelectorAll('select,button,iframe,input')].filter(el=>!el.disabled&&visible(el));
   const first=list[0],last=list.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
  if(e.target===chapter||e.target.matches('input'))return;
  if(['w','a','s','d','e','q','ArrowUp','ArrowDown'].includes(e.key))e.stopPropagation();
  if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();(e.key==='ArrowLeft'?$('#tour-back'):next).click();}
 },true);
 addEventListener('resize',()=>{if(session)requestAnimationFrame(reveal);});
 document.addEventListener('scroll',schedule,true);
 return{start};
}
