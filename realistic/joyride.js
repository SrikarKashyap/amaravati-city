export function installJoyride({walkUI,showPanel,details,assemblyModel,setMode,masterplan,placement,camera,controls,getSelected,getMode,focus,restoreView,allowWelcome=true}){
 const $=s=>document.querySelector(s),key='amaravati-explorer-tour-v1';
 const root=document.createElement('div');root.id='joyride';root.hidden=true;
 root.innerHTML='<div class="tour-spotlight" aria-hidden="true"></div><section class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title"><div class="tour-heading"><span id="tour-progress"></span><button id="tour-close" aria-label="Close guided tour">×</button></div><h2 id="tour-title"></h2><p id="tour-description"></p><div class="tour-actions"><button id="tour-back">Back</button><button id="tour-skip">Skip tour</button><button id="tour-next" class="primary">Next</button></div></section>';
 document.body.append(root);
 const card=root.querySelector('.tour-card'),spot=root.querySelector('.tour-spotlight');
 const touchLayout=()=>innerWidth<=1100||matchMedia('(pointer:coarse)').matches;
 const reset=()=>{showPanel();masterplan();},settings=()=>showPanel('environment');
 const steps=[
  ['#world','Welcome to Amaravati','Explore the capital and its landmarks from above.',reset],
  ['#open-guide','Nine cities, nine identities','Open City guide to discover sports venues, cultural spaces, health campuses and the other theme cities.',reset],
  ['.district-view','Explore a city district','Choose a district for an overview. Its venue buttons take you straight to stadiums, temples, campuses and public spaces.',()=>showPanel('city-guide')],
  ['.transport-guide','Roads and transit','Explore road corridors, highlight reserved bus lanes and view the MRT masterplan.',()=>{showPanel('city-guide');const section=$('.transport-guide');if(section)section.open=true;}],
  ['.guide-documents','Planning and investment','Find the official city master plans, development presentation and university investment prospectus here.',()=>showPanel('city-guide')],
  ['#open-projects','Every destination in one place','Projects lists the landmarks, campuses and district venues, grouped for easy browsing.',reset],
  ['#confirmed-buildings-toggle','Confirmed buildings','Show located confirmed projects and clear illustrative infill from undeveloped plots.',()=>showPanel('projects')],
  ['#project-search','Find your next stop','Search by building, campus or venue name to narrow the list.',()=>showPanel('projects')],
  ['#building-info','Get to know a destination','Select a place to frame its model and open its details.',()=>details(assemblyModel)],
  ['.project-pagination','Keep exploring','Use Previous and Next to move between destinations. Left and right arrow keys work while this panel is open.',()=>details(assemblyModel)],
  ...(walkUI?[['#walk-here','Arrive at the entrance','Walk here takes you to the selected building’s public approach.',()=>details(assemblyModel)]]:[]),
  ['#cutaway','Look inside the Assembly','Reveal interior lifts the Assembly canopy so you can explore the chambers and public spaces.',()=>details(assemblyModel)],
  ['[data-mode="orbit"]','Explore from above','Drag to orbit, scroll or pinch to zoom, and use two fingers to pan on a phone.',reset],
  ...(walkUI?[['#landing-prompt','Choose where to land','Tap Walk, then point at a street or clear ground. A ground marker shows where you can land.',()=>{reset();placement.start();}],
  [()=>touchLayout()?'#walk-controls':'#world','Walk through the city','Use the movement buttons on a phone, or WASD and arrow keys on a keyboard. Drag the view to look around.',()=>{showPanel();setMode('walk');}]]:[]),
  ['[data-mode="fly"]','Take to the sky','Fly lets you move freely above the streets and buildings.',()=>{placement.cancel();reset();setMode('fly');}],
  [()=>touchLayout()?'#altitude-controls':'#world','Rise, lower and move','Use Rise and Lower on a phone, or Q and E on a keyboard. WASD moves you forward and sideways; Shift boosts speed.',()=>setMode('fly')],
  ['#open-navigation','Directions','Road routes between plots and places, with Fly and Drive journeys.',reset],
  ['#open-address-explorer','Address Explorer','Find a plot, building or area in 3D or 2D.',reset],
  ['#open-feedback','Feedback','Report a map issue or suggest a change.',reset],
  ['#home','Return to the capital’s heart','Choose Government core to return to the opening view.',reset],
  ['#open-settings','Make the city your own','Settings brings the lighting, graphics and scene controls together.',reset],
  ['#time','Change the light','Move the time slider to see the city from morning through sunset and evening.',settings],
  ['#quality','Choose your graphics','Battery saver keeps the view lighter. Balanced and High detail offer more detail on capable devices.',settings],
  ['#environment','Control the scene','Switch moving traffic, pedestrians, vegetation and building labels on or off.',settings],
  [()=>getComputedStyle($('.mobile-maker')).display!=='none'?'.mobile-maker':'#maker-credit','More places to explore','Created by Srikar Kashyap. Isometric Amaravati opens the regional map.',reset],
  ['#start-tour','You’re ready to explore','Choose a district or explore a landmark. You can restart this tour whenever you like.',reset]
 ];
 let index=0,active=false,welcomeOpen=false,snapshot=null,returnFocus=null,target=null;
 const remember=()=>{try{localStorage.setItem(key,'seen');}catch{}};
 function draw(){
  const step=steps[index];step[3]?.();
  const selector=typeof step[0]==='function'?step[0]():step[0];target=$(selector);
  if(document.body.dataset.design==='civic'&&selector.startsWith('[data-mode=')){
   target=$(selector.includes('fly')&&touchLayout()?'#walk-controls':'#world');
  }
  if(document.body.dataset.design==='civic'&&!target?.getClientRects().length){
   const key=({'#open-guide':'guide','#open-projects':'places','#open-navigation':'route','#open-address-explorer':'search','#home':'home','#open-settings':'tune','#maker-credit':'credit','.mobile-maker':'credit'})[selector];
   const control=key==='credit'?$('.signature a'):key&&$('#design-ui [data-do="'+key+'"]');
   target=control?.getClientRects().length?control:$('#design-ui [data-do="menu"]');
  }
  if(!target?.getClientRects().length)target=$('#world');
  target.scrollIntoView({block:'nearest',inline:'nearest'});
  $('#tour-progress').textContent=(index+1)+' of '+steps.length;$('#tour-title').textContent=step[1];$('#tour-description').textContent=step[2];$('#tour-back').disabled=index===0;$('#tour-next').textContent=index===steps.length-1?'Finish':'Next';$('#tour-skip').hidden=false;$('#tour-skip').textContent='Skip tour';$('#tour-back').hidden=false;
  requestAnimationFrame(position);$('#tour-next').focus({preventScroll:true});
 }
 function position(){
  if(root.hidden)return;const width=Math.min(350,innerWidth-24);card.style.width=width+'px';
  if(welcomeOpen){spot.hidden=true;card.style.left=Math.max(12,innerWidth-width-16)+'px';card.style.top=Math.max(8,innerHeight-card.offsetHeight-(innerHeight<520?16:92))+'px';return;}
  const current=target?.getClientRects().length?target:$('#world');
  const raw=current.getBoundingClientRect(),panel=current.closest('.panel')?.getBoundingClientRect();
  const r=raw?{left:Math.max(6,raw.left,panel?.left||0),right:Math.min(innerWidth-6,raw.right,panel?.right||innerWidth),top:Math.max(6,raw.top,panel?.top||0),bottom:Math.min(innerHeight-6,raw.bottom,panel?.bottom||innerHeight)}:{left:12,right:innerWidth-12,top:70,bottom:130};
  spot.hidden=false;Object.assign(spot.style,{left:(r.left-5)+'px',top:(r.top-5)+'px',width:Math.max(8,r.right-r.left+10)+'px',height:Math.max(8,r.bottom-r.top+10)+'px'});
  const height=card.offsetHeight;
  if(innerHeight<=520&&innerWidth>innerHeight&&innerWidth<=1100){
   card.style.width=Math.min(320,Math.floor(innerWidth*.47),panel?panel.left-18:Infinity)+'px';
   card.style.left=r.left>innerWidth*.35?'10px':(innerWidth-card.offsetWidth-10)+'px';
   card.style.top=Math.max(8,innerHeight-card.offsetHeight-24)+'px';return;
  }
  let left=Math.min(innerWidth-width-12,Math.max(12,(r.left+r.right-width)/2)),top;
  if(panel&&innerHeight>=innerWidth&&panel.top>height+16)top=panel.top-height-8;
  else if(r.top>height+85)top=r.top-height-18;
  else if(innerHeight-r.bottom>height+24)top=r.bottom+18;
  else if(r.left>width+24){left=r.left-width-18;top=Math.max(82,r.top);}
  else top=innerHeight-height-88;
  if(r.bottom-r.top>innerHeight*.75){left=innerWidth-width-16;top=innerHeight-height-88;}
  Object.assign(card.style,{left:Math.max(12,Math.min(left,innerWidth-width-12))+'px',top:Math.max(70,Math.min(top,innerHeight-height-14))+'px'});
 }
 function close(){
  root.hidden=true;welcomeOpen=false;remember();document.body.classList.remove('tour-running');
  if(active&&snapshot){showPanel();restoreView(snapshot);}
  active=false;returnFocus?.focus({preventScroll:true});
 }
 function start(){
  welcomeOpen=false;returnFocus=document.activeElement;snapshot={selected:getSelected(),mode:getMode(),position:camera.position.clone(),target:controls.target.clone(),rotation:camera.quaternion.clone(),url:location.href};active=true;root.hidden=false;document.body.classList.add('tour-running');index=0;remember();draw();
 }
 $('#start-tour').onclick=start;$('#restart-tour')?.addEventListener('click',start);
 $('#tour-close').onclick=close;$('#tour-skip').onclick=close;$('#tour-back').onclick=()=>{if(index>0){index--;draw();}};
 $('#tour-next').onclick=()=>{if(welcomeOpen){start();return;}if(index===steps.length-1)close();else{index++;draw();}};
 document.addEventListener('keydown',e=>{
  if(root.hidden)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return;}
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(active&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();if(e.key==='ArrowLeft'){if(index>0){index--;draw();}}else $('#tour-next').click();}
  if(e.key==='Tab'){const buttons=[...card.querySelectorAll('button')].filter(b=>!b.hidden&&!b.disabled),first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
 },true);
 addEventListener('resize',()=>{
  if(root.hidden)return;
  if(active)target?.scrollIntoView({block:'nearest',inline:'nearest'});
  requestAnimationFrame(position);
 });document.addEventListener('scroll',position,true);
 return{start,welcome(){let seen=false;try{seen=Boolean(localStorage.getItem(key));}catch{}if(seen||!allowWelcome)return;welcomeOpen=true;root.hidden=false;returnFocus=$('#start-tour');$('#tour-progress').textContent='WELCOME TO THE CAPITAL';$('#tour-title').textContent='Find your way around';$('#tour-description').textContent='Take a quick guided tour of the cities, buildings and settings.';$('#tour-back').hidden=true;$('#tour-skip').textContent='Explore on my own';$('#tour-next').textContent='Show me around';position();$('#tour-next').focus({preventScroll:true});}};
}
