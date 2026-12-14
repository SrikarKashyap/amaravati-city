(()=>{
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)],body=document.body,query=new URLSearchParams(location.search);
let theme=query.get('design')||window.name.split('amv2-')[1]||'go',index=0,ready=false;
const icons={
 menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5l14 14M5 19 19 5',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 route:'m12 2 10 10-10 10L2 12Z M9 15v-4h7m-3-3 3 3-3 3',
 places:'M2 21h20M4 21V9h6V3h7v10h3v8M7 12v2m0 2v2M13 6v1m0 2v1m0 2v1m0 2v1',
 guide:'M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16m6-14v16',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 tune:'M3 6h5m3 0h10M3 12h11m3 0h4M3 18h3m3 0h12M9 4v4m7 2v4m-9 2v4',
 save:'M5 3h14v18l-7-5-7 5z',plot:'M4 6l14-3 3 15-14 3zM6 14l13-3M13 13l1 6',
 compare:'M9 4H3v15h6zM21 7h-6v12h6zM12 2v20',
 walk:'M14 4a1.4 1.4 0 1 0 0-.1M6 13l2-4 5-2 3 5 4 1m-7-6-2 8 4 2 1 5m-5-7-2 4-5 2',
 fly:'M3 10 21 3l-7 18-3-8zM11 13 21 3',orbit:'M21 12a9 9 0 1 0 0 .1M3 12h18m-9-9q-8 9 0 18 8-9 0-18',
 home:'M3 10l9-7 9 7M5 9v12h5v-7h4v7h5V9',tour:'M21 12a9 9 0 1 1 0-.1M10 8l6 4-6 4Z',
 book:'M3 3v18M7 3v18M11 3v18m3-17 4-1 4 17-4 1z',feedback:'M3 4h18v13H9l-6 4zM7 9h10m-10 4h6',
 next:'M4 12h16m-7-7 7 7-7 7',prev:'M20 12H4m7-7-7 7 7 7',
 more:'M5 12h.4M12 12h.4M19 12h.4',pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',road:'M7 3 3 21M17 3l4 18M12 4v3m0 4v3m0 4v3'
};
function svg(name){return '<svg class="symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'}
const commands={
 search:['Address Explorer','open-address-explorer'],route:['Directions','open-navigation'],places:['Projects','open-projects'],guide:['City guide','open-guide'],
 plot:['Find plots','open-find-plots'],save:['Saved plots','open-saved-plots'],compare:['Compare'],road:['Roads'],layers:['Layers'],tune:['Settings','open-settings'],tour:['Guided tour','start-tour'],feedback:['Feedback','open-feedback'],
 home:['Government core','home'],walk:['Walk'],fly:['Fly'],orbit:['Explore'],book:['Model library'],menu:['Menu'],close:['Close'],prev:['Previous landmark'],next:['Next landmark'],down:['Minimise'],up:['Expand']
};
function action(id,label=commands[id][0],cls='',short=''){
 const title=label||commands[id][0];
 if(short)label='<span class="tour-long">'+label+'</span><span class="tour-short">'+short+'</span>';
 return '<button type="button" class="'+cls+'" data-do="'+id+'" aria-label="'+title+'" title="'+title+'">'+svg(id)+(label?'<span>'+label+'</span>':'')+'</button>';
}
const blank=id=>action(id,''),bar=ids=>ids.split(' ').filter(k=>k!=='walk'||!$('button[data-mode="walk"]').disabled).map(k=>action(k)).join('');
const root=document.createElement('div');root.id='design-ui';body.append(root);
const identity='<div class="signature"><img src="/brand/amaravati-logo.webp" alt="Amaravati"><a href="https://srikarkashyap.com" target="_blank" rel="noopener">Srikar Kashyap</a></div>';
const menu=document.createElement('dialog');menu.id='all-tools';menu.innerHTML='<div class="row"><b>Menu</b>'+blank('close')+'</div>'+
 ['search route places guide','plot save compare road','orbit walk fly home','layers tune book tour feedback'].map(ids=>'<div class="tool-group">'+bar(ids)+'</div>').join('')+
 '<a class="related" href="https://isometricindia.com/amaravati-vijayawada-guntur/" target="_blank" rel="noopener">Isometric Amaravati ↗</a>';body.append(menu);
const layers=document.createElement('dialog');layers.id='display';layers.innerHTML='<div class="row"><b>Layers</b>'+blank('close')+'</div>';body.append(layers);
for(const id of ['confirmed-buildings','zones','labels','traffic','vegetation','sky']){
 const source=$('#'+id+'-toggle'),label=document.createElement('label'),input=document.createElement('input');
 input.type='checkbox';input.dataset.from=source.id;input.onchange=()=>{if(source.checked!==input.checked)source.click()};
 label.append(source.parentElement.textContent.trim(),input);layers.append(label);
}
const tour=[
 ['Permanent Legislative Assembly','Legislative Assembly','Government City','design-images/assembly-published-design.jpg'],
 ['Permanent High Court complex','High Court','Justice City','design-images/high-court-published-design.jpg'],
 ['Secretariat and HoD towers — E-11','Secretariat towers','Government City','design-images/secretariat-published-design.jpg'],
 ['Amaravati Quantum Computing Centre','Quantum Centre','Quantum Valley','model-library/references/quantum-centre.webp'],
 ['Dhyana Buddha','Dhyana Buddha','Heritage','model-library/references/dhyana-buddha.webp']
];
const findForm='<form class="jump">'+svg('search')+'<input type="search" aria-label="Search city" placeholder="Place, address or plot code" autocomplete="off"><button aria-label="Search">'+svg('next')+'</button><div class="matches" hidden></div></form>';
const modeStrip='<div class="mode-strip">'+bar('orbit walk fly')+'</div>';
function render(id){
 theme=['go','land','voyage','civic'].includes(id)?id:'go';
 body.dataset.design=theme;

 const top=blank('menu');
 const views={
 go: '<div class="go-top">'+identity+'<div class="go-corner">'+blank('layers')+top+'</div></div>'+
 '<div class="go-dock start"><div class="go-search">'+findForm+action('route','Directions','solid')+'</div><div class="go-links">'+bar('places plot save')+'</div></div>'+
 '<div class="go-orbit resting">'+modeStrip+blank('home')+'</div>',
 land:'<div class="land-head">'+top+identity+'<div class="land-tabs">'+bar('road compare save')+'</div>'+blank('layers')+'</div>'+
 '<div class="land-desk start"><div class="row"><b>Plot finder</b>'+blank('down')+'</div>'+findForm+
 '<div class="land-shortcuts">'+bar('road compare save')+'</div><div class="size-heading">Area <span>sq yd</span></div>'+
 '<div class="sizes">'+['Up to 250','250 – 500','500 – 1,000','1,000 +'].map((k,i)=>'<button data-size="'+i+'">'+k+'</button>').join('')+'</div>'+
 '<div class="land-bottom">'+action('search','Pick on map','pick').replace(svg('search'),svg('pin'))+action('plot','All filters','solid')+'</div></div>'+
 '<div class="land-float resting">'+blank('route')+blank('places')+blank('home')+'</div>',
 voyage:'<div class="voy-head">'+identity+'<div>'+blank('search')+action('places')+top+'</div></div>'+
 '<section class="voy-deck start" aria-label="Landmarks"><div class="voy-line"><span>Landmarks</span>'+blank('down')+'</div><div class="film"></div><div class="voy-foot">'+blank('prev')+'<div class="stops"></div>'+blank('next')+'</div></section>'+
 '<div class="voy-camera resting">'+bar('walk fly')+'</div>',
 civic:'<div class="ap-head">'+identity+'<div class="ap-name"><b lang="te">అమరావతి</b><span>Andhra Pradesh</span></div><div class="ap-nav">'+action('home')+action('tour',undefined,'','Tour')+bar('book tune')+'</div>'+top+'</div>'+
 '<section class="service start"><div class="row"><b>Map services</b>'+blank('down')+'</div><div class="service-grid">'+bar('search route plot compare places layers')+'</div><div class="service-foot">'+bar('save guide')+'</div></section>'
 };
 root.innerHTML=views[theme]+'<button id="restore-start" hidden>'+svg('up')+({land:'Plot finder',civic:'Map services',voyage:'Landmarks',go:'Search'})[theme]+'</button>'+
 '<div class="exit-mode">'+action('orbit','Exit')+'</div>';
 if(theme==='voyage'){film();illustrate()}
 const form=root.querySelector('.jump');if(form)searchSetup(form);
 sync();
}
function projectRows(){
 if($('#project-search').value){$('#project-search').value='';$('#project-search').dispatchEvent(new Event('input'))}
 return all('#project-list .project-row');
}
function choose(name){
 const match=projectRows().find(b=>b.querySelector('strong').textContent===name);
 if(match){match.click();return}
 lookup(name)
}
function lookup(value){
 if($('#address-explorer').hidden)$('#open-address-explorer').click();
 const input=$('#explorer-address');input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
 $('#explorer-form').requestSubmit();
}
function searchSetup(form){
 const input=form.querySelector('input'),list=form.querySelector('.matches');
 function draw(){
  const query=input.value.toLowerCase().trim();list.replaceChildren();
  const found=projectRows().map(b=>b.querySelector('strong').textContent).filter(n=>n.toLowerCase().includes(query)).slice(0,4);
  for(const title of found){
   const b=document.createElement('button');b.type='button';b.innerHTML=svg('places');b.append(title);
   b.onclick=()=>{list.hidden=true;input.value='';choose(title)};list.append(b);
  }
  if(query||!found.length){const b=document.createElement('button');b.innerHTML=svg('pin');b.append('Look up address');list.append(b)}
  list.hidden=false;
 }
 input.onfocus=draw;input.oninput=draw;
 form.onfocusout=e=>{
  if(!form.contains(e.relatedTarget)&&!list.matches(':active'))list.hidden=true;
 };
 document.addEventListener('pointerdown',outside);
 function outside(e){
  if(!form.isConnected){document.removeEventListener('pointerdown',outside);return}
  if(!form.contains(e.target))list.hidden=true;
 }
 list.onpointerdown=e=>{if(e.pointerType==='mouse')e.preventDefault()};
 form.onsubmit=e=>{e.preventDefault();list.hidden=true;const t=input.value.trim();input.blur();if(t)lookup(t);else $('#open-address-explorer').click()};
 input.onkeydown=e=>{if(e.key==='Escape'){list.hidden=true;input.blur()}if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('button')?.focus()}};
}
function film(){
 const item=tour[index];
 $('.film').innerHTML='<button class="picture"><img src="/'+item[3]+'" alt=""><span><small>0'+(index+1)+' / 05　 '+item[2]+'</small><b>'+item[1]+'</b></span>'+svg('next')+'</button>';
 $('.picture').onclick=()=>choose(item[0]);
 $('.stops').innerHTML=tour.map((t,i)=>'<button data-stop="'+i+'" aria-label="'+t[1]+'" aria-pressed="'+(i===index)+'"></button>').join('');
}

function sync(){
 const current=body.dataset.flowPanel||'map';
 root.querySelectorAll('[data-do]').forEach(b=>{
  const key=b.dataset.do,target=commands[key]?.[1];
  if(target)b.classList.toggle('selected',$('#'+target)?.getAttribute('aria-expanded')==='true');
 });
 if(current!=='map')$('.matches')?.setAttribute('hidden','');
 if(theme==='land'&&current==='plot-workspace'){
  const tab=$('#plot-workspace-tabs [aria-pressed=true]')?.dataset.tab;
  all('.land-tabs button').forEach(b=>b.classList.toggle('selected',({road:'roads',compare:'compare',save:'saved'})[b.dataset.do]===tab));
 }
}
function afterTools(fn){
 if(!$('#plot-workspace').hidden){fn();return}
 const obs=new MutationObserver(()=>{if(!$('#plot-workspace').hidden){obs.disconnect();fn()}});
 if($('#plot-workspace'))obs.observe($('#plot-workspace'),{attributes:true,attributeFilter:['hidden']});
 setTimeout(()=>obs.disconnect(),8000);$('#open-find-plots').click();
}
function tool(tab){afterTools(()=>$('#plot-workspace-tabs [data-tab="'+tab+'"]').click())}
function area(n){
 const [a,b]=[['',250],[250,500],[500,1000],[1000,'']][n];
 afterTools(()=>{
  if(!$('#find-plots-form'))$('#plot-workspace-tabs [data-tab=find]').click();
  const form=$('#find-plots-form');if(!form)return;
  form.elements.minArea.value=a;form.elements.maxArea.value=b;
  $('#plot-workspace').scrollTop=0;
 });
}
function run(k,button){
 if(k==='tour'&&!ready&&$('#loading')){
  // An early tap should launch the tour as soon as the first city frame is ready.
  const loaded=new MutationObserver(()=>{
   if(!$('#loading')){loaded.disconnect();run(k,button);}
  });
  if(body)loaded.observe(body,{childList:true});return;
 }
 if(k==='menu'){menu.showModal();return}
 menu.close();layers.close();
 if(k==='close')return;
 if(k==='layers'){layers.querySelectorAll('input').forEach(i=>i.checked=$('#'+i.dataset.from).checked);layers.showModal();return}
 if(k==='book'){location.assign('/model-library.html?finish='+document.documentElement.dataset.finish);return}
 if(k==='next'||k==='prev'){index=(index+(k==='next'?1:4))%5;film();return}
 if(k==='down'){$('.start').hidden=true;$('#restore-start').hidden=false;return}
 if(k==='compare'||k==='road'){tool(k==='compare'?k:'roads');return}
 if(k==='search'&&button.classList.contains('pick')){
  if($('#address-explorer').hidden)$('#open-address-explorer').click();
  $('#explorer-pick').click();return
 }
 if(k==='plot'&&!$('#plot-workspace').hidden){tool('find');return}
 if(k==='save'&&!$('#plot-workspace').hidden){tool('saved');return}
 const target=commands[k][1];if(target)$('#'+target).click();else $('button[data-mode="'+k+'"]')?.click();
}
document.addEventListener('click',e=>{
 if(e.target===menu||e.target===layers){e.target.close();return}
 const btn=e.target.closest('[data-do],[data-stop],[data-size],#restore-start');if(!btn)return;
 if(btn.id==='restore-start'){$('.start').hidden=false;btn.hidden=true;return}
 if('stop' in btn.dataset){index=Number(btn.dataset.stop);film();return}
 if('size' in btn.dataset){area(Number(btn.dataset.size));return}
 run(btn.dataset.do,btn)
});
const features=document.createElement('div');features.className='building-art';$('#info-name').before(features);
const refs=new Map(tour.map(item=>[item[0],item[3]]));
function placeArt(){
 const path=refs.get($('#info-name').textContent);
 features.hidden=!path;
 features.replaceChildren();
 if(path){const img=new Image();img.src='/'+path;img.alt='Design reference';features.append(img)}
}
if($('#info-name'))new MutationObserver(placeArt).observe($('#info-name'),{childList:true});
let catalogue;
async function illustrate(){
 const list=$('#project-list');
 if(theme!=='voyage'||$('#projects').hidden||!list.childElementCount)return;
 catalogue??=fetch('/model-library/manifest.json').then(r=>r.json()).then(data=>
  new Map(data.models.map(m=>[m.name,m.references?.[0]?.image||m.thumbnail]))
 ).catch(()=>new Map());
 const images=await catalogue;
 for(const item of list.querySelectorAll('.project-row')){
  const url=images.get(item.querySelector('strong')?.textContent);
  if(!url||item.querySelector('.project-image'))continue;
  const img=new Image();img.className='project-image';img.alt='';img.loading='lazy';img.src=url;
  img.onerror=()=>img.remove();item.prepend(img);
 }
}
const galleryObserver=new MutationObserver(illustrate);
if($('#project-list'))galleryObserver.observe($('#project-list'),{childList:true});
if($('#projects'))galleryObserver.observe($('#projects'),{attributes:true,attributeFilter:['hidden']});
$('#plot-workspace').append($('#clear-plot-highlights'));
function tweak(){
 const row=$('#plot-investor-details>.plot-actions');
 if(row&&!row.dataset.grouped){
  row.dataset.grouped='yes';
  const [save,compare,share,print]=row.querySelectorAll('button');
  compare?.classList.add('primary');
  if(share&&print){
   const more=document.createElement('details');more.className='exports';
   more.innerHTML='<summary>'+svg('more')+'<span>Share / PDF</span></summary><div></div>';
   more.lastChild.append(share,print);row.append(more);
   more.addEventListener('click',e=>{if(e.target.closest('button'))more.open=false});
  }
  const detail=$('#plot-investor-details .plot-facts');
  if(detail){
   const dl=detail.querySelector('dl'),summary=document.createElement('div');summary.className='quick-facts';
   for(const dt of dl.querySelectorAll('dt')){
    if(!['Area','Dimensions','Mapped land use'].includes(dt.textContent))continue;
    const field=document.createElement('div'),value=document.createElement('strong');field.textContent=dt.textContent;value.textContent=dt.nextElementSibling.textContent;field.append(value);summary.append(field);
   }
   row.after(summary);
  }
 }
 const filters=$('#find-plots-form');
 if(filters&&!filters.querySelector('details')){
  const items=[...filters.children],more=document.createElement('details');
  more.innerHTML='<summary>Roads, corners & distance</summary>';
  items[3].before(more);more.append(...items.slice(3,-1));
  filters.prepend(items[2]);
  more.addEventListener('invalid',()=>more.open=true,true);
 }
 for(const tr of all('.plot-comparison tbody tr')){
  for(const cell of tr.querySelectorAll('td'))cell.dataset.field=tr.cells[0].textContent;
 }
 sync();
}
if($('#plot-investor-details'))new MutationObserver(tweak).observe($('#plot-investor-details'),{childList:true});
if($('#plot-workspace-content'))new MutationObserver(tweak).observe($('#plot-workspace-content'),{childList:true});
if(body)new MutationObserver(sync).observe(body,{attributes:true,attributeFilter:['data-flow-panel']});
$('#address-explorer h2').textContent='Address';
$('#open-plot-tools').textContent='Find plots';
$('#environment h2').textContent='Settings';
$('#plot-workspace h2').textContent='Plots';
for(const b of all('.panel-head button[id^=close],.navigation-head button[id^=close]'))b.innerHTML=svg('close');
function start(){
 if(ready||$('#loading'))return;ready=true;boot.disconnect();
 sync();
}
const boot=new MutationObserver(start);if(body)boot.observe(body,{childList:true});
render('civic');start();
})();
