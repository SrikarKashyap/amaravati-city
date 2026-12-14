import {putReport} from './report-store.js';
import {formatTrip,DRIVE_TIME_HINT} from './drive-time.js';
import {createContextMaps,satelliteView,gpsFor} from './plot-report-model.js';
import {SQYD,escapeHTML as esc,cleanSaved,shareURL,parcelSVG,routeSVG,dimensions} from './plot-tools-core.js';
const STORE='amaravati-plot-shortlist-v1',WORKER_VERSION='8b016412e0';
export function installPlotTools({groups,showPanel,openExplorer,focusProject,routeBetween,setOverlay,loadGzip,mapData,capturePlot,getReportReady,getCurrent}){
 const contextMap=createContextMaps(mapData);
 const $=s=>document.querySelector(s),panel=$('#plot-workspace'),content=$('#plot-workspace-content'),factsRoot=$('#plot-investor-details');
 let compareToken=0,renderToken=0,idleTimer;let worker=null,sequence=0,active=null,activeFacts=null,tab='saved',compare=[],factsCache=new Map(),nearToken=0,selectedToken=0,searchToken=0,routeResults={},comparisonDestination=new URLSearchParams(location.search).get('compareTo'),roads=null,saved=[];
 try{saved=cleanSaved(JSON.parse(localStorage.getItem(STORE)||'[]'));}catch{}
 const waiting=new Map(),pages=new Map();let renderedTab=null,frameComparison=false;
 showPanel.register?.('plot-workspace',()=>{const value=tab,nodes=[...content.childNodes],scroll=panel.scrollTop,selected=[...compare],destination=comparisonDestination,trips=routeResults;return ()=>{tab=renderedTab=value;content.replaceChildren(...nodes);panel.scrollTop=scroll;if(value==='compare'){compare=selected;comparisonDestination=destination;routeResults=trips;}updateTabs();};});
 function request(type,payload){clearTimeout(idleTimer);if(!worker){const url=new URL('./plot-tools.worker.js',import.meta.url);url.searchParams.set('v',WORKER_VERSION);worker=new Worker(url,{type:'module'});worker.onmessage=({data})=>{const pending=waiting.get(data.id);if(!pending)return;waiting.delete(data.id);data.error?pending.reject(Error(data.error)):pending.resolve(data.result);if(!waiting.size)idleTimer=setTimeout(()=>{worker?.terminate();worker=null;},45000);};worker.onerror=()=>{for(const p of waiting.values())p.reject(Error('Plot data unavailable. Try again.'));waiting.clear();worker.terminate();worker=null;};}return new Promise((resolve,reject)=>{const id=++sequence;waiting.set(id,{resolve,reject});worker.postMessage({id,type,payload});});}
 const candidates=groups.filter(r=>!r.unlocated&&r.site.kind!=='district-amenity'&&r.site.world);
 const projects=candidates.map(r=>({id:r.site.id,name:r.site.name,point:r.entrance||r.site.world,record:r}));
 const distance=n=>n>=1000?(n/1000).toFixed(2)+' km':Math.round(n)+' m';
 const area=r=>Math.round(r.area/SQYD).toLocaleString()+' sq yd · '+Math.round(r.area).toLocaleString()+' m²';
 const status=s=>({'operational':'Operating','construction':'Under construction','approved-preconstruction':'Approved','approved-tendered':'Tendered','foundation-announced':'Foundation announced','land-agreement':'Land agreement','pmc-awarded':'PMC awarded','planned':'Planned'}[s]||'Status unrecorded');
 const option=p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>';
 function persist(){try{localStorage.setItem(STORE,JSON.stringify(saved));}catch{notify('Could not save on this device.');}updateCounts();}
 function updateCounts(){$('#open-saved-plots').textContent='Saved '+saved.length;}
 function notify(message){$('#plot-tools-status').textContent=message;$('#explorer-tools-status').textContent=message;}
 async function facts(codes){const missing=codes.filter(c=>!factsCache.has(c));if(missing.length){const rows=await request('facts',missing);rows.forEach((r,i)=>factsCache.set(missing[i],r));}return codes.map(c=>factsCache.get(c));}
 function button(label,fn,cls=''){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;return b;}
 function docLink(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener';return a;}
 function addSaved(code){if(!saved.some(p=>p.code===code)){if(saved.length>=100){notify('Shortlist full. Remove a plot first.');return;}saved.push({code,note:'',price:null});persist();}notify('Saved');renderFacts();}
 function addCompare(code){if(!compare.includes(code)){if(compare.length===4){notify('Compare up to four plots.');return;}compare.push(code);}open('compare',{nested:true,focus:true});}
 async function select(endpoint){const token=++selectedToken;active=endpoint;activeFacts=null;factsRoot.replaceChildren();notify('');if(!endpoint?.rings)return;factsRoot.textContent='Loading plot details…';try{const [r]=await facts([endpoint.name]);if(token!==selectedToken)return;activeFacts=r;if(!r){factsRoot.textContent='Plot facts unavailable.';return;}renderFacts();}catch(e){if(token===selectedToken)factsRoot.textContent=e.message;}}
 function renderFacts(){factsRoot.replaceChildren();const r=activeFacts;if(!r)return;
  const actions=document.createElement('div');actions.className='plot-actions';actions.append(button(saved.some(s=>s.code===r.code)?'Saved ✓':'Save plot',()=>addSaved(r.code)),button('Compare',()=>addCompare(r.code)),button('Share',()=>share([r.code],'saved')),button('Print / PDF',()=>printReport([r])));factsRoot.append(actions);
  const detail=document.createElement('details');detail.className='plot-facts';detail.innerHTML='<summary>Plot facts</summary>'+parcelSVG(r)+'<dl><dt>Area</dt><dd>'+esc(area(r))+'</dd><dt>Measurements</dt><dd>'+esc(r.areaBasis)+'</dd><dt>Dimensions</dt><dd>'+esc(dimensions(r))+'</dd><dt>Corner</dt><dd>'+(r.corner?'Yes':'Not identified')+'</dd><dt>Mapped land use</dt><dd>'+esc(r.zone||'Not recorded')+'</dd>'+(r.fsi?'<dt>Mapped FSI</dt><dd>'+esc(r.fsi)+'</dd>':'')+'</dl>';
  const surrounding=document.createElement('p');surrounding.textContent=r.surroundings.length?'Surroundings: '+r.surroundings.join(' · '):'';detail.append(surrounding);
  const docs=document.createElement('div');docs.className='plot-docs';docs.append(docLink('CRDA zoning & amendments ↗','https://crda.ap.gov.in/apcrdav2/Views/AmaravatiMasterPlans.aspx'),docLink('Land-use master plan ↗','https://crda.ap.gov.in/APCRDAdocs/Downloads/MasterPlans/DetailedMasterPlanNR.pdf'),docLink('Plot GIS source ↗','https://gis.apcrda.org/lps/index.html'));detail.append(docs);factsRoot.append(detail);
  const nearby=document.createElement('details');nearby.innerHTML='<summary>Nearby development</summary><div class="nearby-projects"></div>';let loaded=false;nearby.ontoggle=()=>{if(nearby.open&&!loaded){loaded=true;nearbyProjects(r,nearby.querySelector('div'));}};factsRoot.append(nearby);
 }
 async function nearbyProjects(r,container){const token=++nearToken;container.textContent='Calculating road distances…';const nearby=projects.filter(p=>p.name!==r.code).sort((a,b)=>Math.hypot(a.point[0]-r.point[0],a.point[1]-r.point[1])-Math.hypot(b.point[0]-r.point[0],b.point[1]-r.point[1])).slice(0,8);
  try{const results=await request('routes',nearby.map(p=>({key:p.id,from:{name:r.code,point:r.point},to:{name:p.name,point:p.point}})));if(token!==nearToken)return;container.replaceChildren();
   for(const route of results.filter(r=>!r.error).sort((a,b)=>a.distance-b.distance)){const p=nearby.find(p=>p.id===route.key),s=p.record.site,card=document.createElement('article');card.className='plot-card';const title=document.createElement('strong');title.textContent=p.name;const meta=document.createElement('p');meta.textContent=status(s.status)+' · '+formatTrip(route.distance,route.driveTime);meta.title=DRIVE_TIME_HINT;card.append(title,meta,button('View',()=>focusProject(p.record)),button('Directions',()=>routeBetween(active,p.record)));container.append(card);}if(!container.children.length)container.textContent='No connected routes in this area.';
  }catch(e){container.textContent=e.message;}
 }
 function rememberPage(){if(renderedTab)pages.set(renderedTab,{nodes:[...content.childNodes],scroll:panel.scrollTop});}
 function restorePage(value){const page=pages.get(value);tab=value;renderedTab=value;content.replaceChildren(...page.nodes);panel.scrollTop=page.scroll;updateTabs();}
 function updateTabs(){$('#clear-plot-highlights').hidden=tab==='compare';$('#plot-workspace-tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));}
 function open(value='saved',{nested=false,focus=false}={}){frameComparison=focus;rememberPage();if(nested&&renderedTab&&value!==tab&&!panel.hidden){const previous=tab;showPanel.checkpoint?.(()=>restorePage(previous));}tab=value;showPanel('plot-workspace');if(pages.has(value)&&value==='find'){restorePage(value);return;}if(renderedTab===value&&value==='roads')return;render();}
 async function render(){renderedTab=tab;pages.delete(tab);const renderId=++renderToken;content.replaceChildren();panel.scrollTop=0;$('#clear-plot-highlights').hidden=tab==='compare';$('#plot-workspace-tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));notify('');if(tab==='find')return renderFind();if(tab==='roads')return renderRoads();content.textContent='Loading plots…';const codes=tab==='compare'?compare:saved.map(s=>s.code);try{const rows=(await facts(codes)).filter(Boolean);if(renderId!==renderToken)return;if(tab==='compare')renderCompare(rows);else renderSaved(rows);}catch(e){content.textContent=e.message;}}
 function renderSaved(rows){content.replaceChildren();if(!rows.length){content.textContent='Save plots from Address Explorer.';return;}
  const bar=document.createElement('div');bar.className='plot-actions';const chosen=()=>rows.filter(r=>compare.includes(r.code)),updateActions=()=>{for(const b of bar.children)b.disabled=!chosen().length;};bar.append(button('Compare selected',()=>{compare=chosen().map(r=>r.code);open('compare',{nested:true});}),button('Share selected',()=>share(chosen().map(r=>r.code))),button('Print / PDF',()=>printReport(chosen())));updateActions();content.append(bar);
  for(const r of rows){const value=saved.find(s=>s.code===r.code),card=document.createElement('article');card.className='plot-card';card.innerHTML='<label class="plot-select"><input type="checkbox" '+(compare.includes(r.code)?'checked':'')+' aria-label="Compare '+esc(r.code)+'"><strong>'+esc(r.code)+'</strong></label><p>'+esc(r.village)+' · '+esc(area(r))+'</p><label>Asking price / sq yd (₹)<input class="plot-price" type="number" min="0" step="any" value="'+esc(value.price||'')+'"></label><label>Private note<textarea maxlength="2000" rows="2">'+esc(value.note)+'</textarea></label>';
   card.querySelector('input[type=checkbox]').onchange=e=>{if(e.target.checked){if(compare.length>=4){e.target.checked=false;notify('Compare up to four plots.');return;}compare.push(r.code);}else compare=compare.filter(c=>c!==r.code);updateActions();};
   card.querySelector('.plot-price').oninput=e=>{value.price=Number(e.target.value)>0?Number(e.target.value):null;persist();};card.querySelector('textarea').oninput=e=>{value.note=e.target.value;persist();};const bar=document.createElement('div');bar.className='plot-actions';bar.append(button('View plot',()=>openExplorer(r.code)),button('Remove',()=>{saved=saved.filter(p=>p.code!==r.code);compare=compare.filter(c=>c!==r.code);persist();render();}));card.append(bar);content.append(card);
  }
 }
 function renderCompare(rows){
  compare=rows.map(r=>r.code);content.replaceChildren();++compareToken;
  const addForm=document.createElement('form');addForm.className='compare-add-form';addForm.innerHTML='<label for="compare-add-code">'+(rows.length?'Add another plot':'Add a plot')+'</label><div><input id="compare-add-code" type="search" placeholder="Plot code" list="compare-saved-plots" autocomplete="off" maxlength="80" required><button type="submit" class="primary">Add plot</button></div><datalist id="compare-saved-plots">'+saved.filter(s=>!compare.includes(s.code)).map(s=>'<option value="'+esc(s.code)+'"></option>').join('')+'</datalist><p class="compare-add-status" role="status"></p>';
  addForm.onsubmit=async e=>{e.preventDefault();const input=addForm.querySelector('input'),code=input.value.trim().replace(/[\u2010-\u2015\u2212]/g,'-').replace(/\s*-\s*/g,'-').toUpperCase(),message=addForm.querySelector('p'),submit=addForm.querySelector('button');if(compare.includes(code)){message.textContent='Already added.';return;}if(compare.length>=4){message.textContent='Compare up to four plots.';return;}submit.disabled=true;message.textContent='Finding plot…';try{const [r]=await facts([code]);if(!r){message.textContent='Plot not found.';return;}compare.push(r.code);if(tab==='compare')render();}catch(e){message.textContent=e.message;}finally{submit.disabled=false;}};
  if(rows.length<2){
   if(rows[0]){const card=document.createElement('div');card.className='compare-selected-plot';const r=rows[0];card.innerHTML='<div><strong>'+esc(r.code)+'</strong><p>'+esc(r.village)+' · '+esc(area(r))+'</p></div>';const remove=button('×',()=>{compare=[];render();});remove.setAttribute('aria-label','Remove '+r.code);card.append(remove);content.append(card);}
   content.append(addForm);setOverlay({plots:rows,focus:frameComparison});frameComparison=false;return;
  }
  const table=document.createElement('div');table.className='plot-comparison';table.dataset.columns=String(rows.length);const fields=[['Village',r=>r.village],['Area',area],['Dimensions',dimensions],['Mapped zone',r=>r.zone||'Not recorded'],['Road reserve',r=>r.frontages.map(f=>'≈'+f.roadWidth+' m').join(' · ')||'Not mapped'],['Corner',r=>r.corner?'Yes':'Not identified']];
  if(rows.some(r=>r.fsi))fields.push(['Mapped FSI',r=>r.fsi||'—']);
  if(rows.some(r=>saved.find(p=>p.code===r.code)?.price))fields.push(['Asking / sq yd',r=>{const price=saved.find(p=>p.code===r.code)?.price;return price?'₹'+price.toLocaleString():'—';}],['Asking total',r=>{const price=saved.find(p=>p.code===r.code)?.price;return price?'₹'+Math.round(price*r.area/SQYD).toLocaleString():'—';}]);
  table.innerHTML='<table><thead><tr><th>Plot</th>'+rows.map(r=>'<th><button class="compare-plot-link" data-view="'+esc(r.code)+'">'+esc(r.code)+'</button><button class="compare-remove" data-remove="'+esc(r.code)+'" aria-label="Remove '+esc(r.code)+'">×</button></th>').join('')+'</tr></thead><tbody>'+fields.map(([name,read])=>'<tr><th>'+name+'</th>'+rows.map(r=>'<td>'+esc(read(r))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  for(const b of table.querySelectorAll('[data-view]'))b.onclick=()=>{const r=rows.find(row=>row.code===b.dataset.view);openExplorer({name:r.code,point:r.point,rings:r.rings,village:r.village,category:r.category,area:r.area});};for(const b of table.querySelectorAll('[data-remove]'))b.onclick=()=>{compare=compare.filter(c=>c!==b.dataset.remove);render();};content.append(table);
  if(rows.length<4){const add=document.createElement('details');add.className='compare-secondary';add.innerHTML='<summary>Add another plot</summary>';addForm.querySelector('label').className='sr-only';add.append(addForm);content.append(add);}
  const routes=document.createElement('details');routes.className='compare-secondary';routes.innerHTML='<summary>Distances</summary><label for="compare-destination">Destination</label><select id="compare-destination" aria-label="Distance to"><option value="">Choose destination</option>'+projects.map(option).join('')+'</select><div class="compare-road-results" aria-live="polite"></div>';const select=routes.querySelector('select'),result=routes.querySelector('.compare-road-results');select.value=comparisonDestination||'';
  function drawDistances(){result.replaceChildren();if(!comparisonDestination)return;for(const r of rows){const row=document.createElement('p'),trip=routeResults[r.code];row.textContent=r.code+' · '+(trip?.error?'No connected route':trip?formatTrip(trip.distance,trip.driveTime):'—');row.title=DRIVE_TIME_HINT;result.append(row);}}
  select.onchange=async()=>{const token=++compareToken;comparisonDestination=select.value;routeResults={};if(!comparisonDestination){drawDistances();return;}const to=projects.find(p=>p.id===comparisonDestination);if(!to)return;result.textContent='Calculating…';try{const trips=await request('routes',rows.map(r=>({key:r.code,from:{name:r.code,point:r.point},to:{name:to.name,point:to.point}})));if(token!==compareToken||!result.isConnected)return;routeResults=Object.fromEntries(trips.map(r=>[r.key,r]));drawDistances();}catch(e){if(token===compareToken)result.textContent=e.message;}};
  let distancesLoaded=false;routes.ontoggle=()=>{if(routes.open&&!distancesLoaded){distancesLoaded=true;if(comparisonDestination&&rows.some(r=>!routeResults[r.code]))select.onchange();else drawDistances();}};content.append(routes);
  const more=document.createElement('details');more.className='compare-secondary';more.innerHTML='<summary>More</summary>';const actions=document.createElement('div');actions.className='plot-actions';actions.append(button('Share',()=>share(rows.map(r=>r.code))),button('Report / PDF',()=>printReport(rows)),button('Show on map',()=>{showPanel.map();setOverlay({plots:rows,focus:true});}),button('Clear highlights',()=>setOverlay({})));more.append(actions);content.append(more);setOverlay({plots:rows,focus:frameComparison});frameComparison=false;
 }
 async function renderFind(){content.innerHTML='<form id="find-plots-form" class="plot-search-form"><label>Village<select name="village" aria-label="Village"><option value="">All villages</option></select></label><label>Mapped use<select name="use" aria-label="Mapped use"><option value="">Any</option></select></label><div class="plot-fields"><label>Min sq yd<input type="number" name="minArea" min="0"></label><label>Max sq yd<input type="number" name="maxArea" min="0"></label></div><div class="plot-fields"><label>Min road reserve (m)<input type="number" name="minRoad" min="0"></label><label>Road facing<select name="facing" aria-label="Road facing"><option value="">Any</option>'+['N','NE','E','SE','S','SW','W','NW'].map(n=>'<option>'+n+'</option>').join('')+'</select></label></div><label class="toggle"><input type="checkbox" name="corner">Corner plots</label><label>Distance to<select name="destination" aria-label="Distance to"><option value="">Any destination</option>'+projects.map(option).join('')+'</select></label><label>Within (km)<input type="number" name="maxKm" min=".1" step=".1"></label><button type="submit" class="primary">Find plots</button></form><div id="plot-search-results" aria-live="polite"></div>';
  const form=content.querySelector('form'),results=content.querySelector('#plot-search-results');form.onsubmit=e=>e.preventDefault();form.querySelector('button').disabled=true;try{const options=await request('options');if(!form.isConnected)return;for(const key of ['villages','uses']){const select=form.elements[key==='villages'?'village':'use'];for(const value of options[key]){const o=document.createElement('option');o.value=value;o.textContent=value;select.append(o);}}}catch(e){results.textContent=e.message;}form.querySelector('button').disabled=false;
  form.onsubmit=async e=>{e.preventDefault();const q=Object.fromEntries(new FormData(form));q.corner=form.elements.corner.checked;for(const key of ['minArea','maxArea','minRoad','maxKm'])q[key]=Number(q[key])||0;if(q.maxArea&&q.minArea>q.maxArea){results.textContent='Maximum area must exceed minimum area.';return;}if(Boolean(q.destination)!==Boolean(q.maxKm)){results.textContent='Choose a destination and distance.';return;}q.destination=projects.find(p=>p.id===q.destination);if(q.destination)q.destination={name:q.destination.name,point:q.destination.point};const token=++searchToken;results.textContent='Searching plots…';form.querySelector('button').disabled=true;try{const result=await request('search',q);if(token!==searchToken||!results.isConnected)return;results.replaceChildren();const heading=document.createElement('p');heading.textContent=result.rows.length?(result.limited?'Showing first 50 matches':'Matches: '+result.rows.length):'No matching plots.';results.append(heading);const highlighted=[];for(const r of result.rows){const card=document.createElement('article');card.className='plot-card';card.innerHTML='<strong>'+esc(r.code)+'</strong><p>'+esc(r.village)+' · '+esc(area(r))+(r.roadDistance?' · '+formatTrip(r.roadDistance,r.driveTime):'')+'</p><p>'+esc(r.zone||'Zone unrecorded')+'</p>';if(r.driveTime)card.title=DRIVE_TIME_HINT;card.append(button('View plot',()=>openExplorer(r.code)),button('Save',()=>addSaved(r.code)),button('Compare',()=>addCompare(r.code)));results.append(card);highlighted.push(r);}const full=(await facts(highlighted.map(r=>r.code))).filter(Boolean);if(token===searchToken&&results.isConnected)setOverlay({plots:full,focus:true});}catch(e){results.textContent=e.message;}finally{form.querySelector('button').disabled=false;}};
 }
 async function renderRoads(){content.textContent='Loading road coverage…';try{roads??=await loadGzip('./data/transport-inventory.json.gz');if(tab!=='roads')return;content.replaceChildren();const source=document.createElement('p');source.textContent='GIS alignments · checked '+roads.checkedDate;content.append(source);const select=document.createElement('select');select.setAttribute('aria-label','Road status layer');select.innerHTML='<option value="all">All documented corridors</option><option value="partly-open">Partly open</option><option value="open">Verified fully open</option>';const list=document.createElement('div');const draw=()=>{const rows=roads.corridors.filter(r=>select.value==='all'||r.status===select.value);setOverlay({roads:rows});list.replaceChildren();if(!rows.length){list.textContent='No fully open corridors recorded in this dataset.';return;}for(const r of rows){const card=document.createElement('article');card.className='plot-card';card.innerHTML='<strong>'+esc(r.name)+'</strong><p>'+r.rowM+' m reserve · '+(r.status==='partly-open'?'Partly open':'Documented corridor')+'</p>';card.append(button('View corridor',()=>{showPanel.map();setOverlay({roads:[r],focus:true});}));list.append(card);}};select.onchange=draw;content.append(select,list,docLink('CRDA transport master plan ↗',roads.planningMap.source));draw();}catch(e){content.textContent=e.message;}}
 function share(codes,value='compare',preview=false){
  const url=new URL(shareURL(location.href,codes,'report'));if(comparisonDestination&&value==='compare')url.searchParams.set('compareTo',comparisonDestination);
  const holder=$('#plot-workspace').hidden?factsRoot:content;holder.querySelector('.plot-share')?.remove();const box=document.createElement('div');box.className='plot-share';const input=document.createElement('input');input.readOnly=true;input.value=url.href;input.setAttribute('aria-label','Shareable plot link');const copy=button('Copy link',async()=>{try{await navigator.clipboard.writeText(url.href);copy.textContent='Copied';}catch{input.focus();input.select();copy.textContent='Select link';}});box.append(input,copy);if(!preview)box.append(button('Close',()=>box.remove()));if(navigator.share&&matchMedia('(pointer:coarse)').matches)box.append(button('Share…',()=>navigator.share({title:'Amaravati plot report',url:url.href}).catch(error=>{if(error.name!=='AbortError')notify('Could not share. Copy the link instead.');})));if(preview)return box;holder.prepend(box);input.focus();input.select();
 }
 function makeReport(rows){
   const url=shareURL(location.href,rows.map(r=>r.code),rows.length>1?'compare':'saved'),reportURL=new URL(shareURL(location.href,rows.map(r=>r.code),'report'));if(comparisonDestination&&rows.some(r=>routeResults[r.code]))reportURL.searchParams.set('compareTo',comparisonDestination);
   return {reportURL:reportURL.href,version:3,createdAt:new Date().toISOString(),url,destination:projects.find(p=>p.id===comparisonDestination)?.name||'',rows:rows.map(r=>({...r,gps:gpsFor(r.point),contextSVG:contextMap(r),routeMapSVG:routeResults[r.code]?.points?contextMap(r,{route:routeResults[r.code]}):null,satellite:satelliteView(r),cityImage:capturePlot?.(r)||null,route:routeResults[r.code]||null}))};
 }
 async function printReport(rows,{sameTab=false}={}){
  if(!rows.length||rows.length>4){notify('Select one to four plots for the report.');return false;}
  const token=Date.now().toString(36),address=new URL('../plot-report.html',import.meta.url).href+'#'+token;
  // Reserve the report window during the click, before any rendering or storage work.
  const target=sameTab?null:window.open(address,'_blank'),inPlace=sameTab||!target;
  notify('Preparing report…');
  try{
   await new Promise(resolve=>setTimeout(resolve,0));
   const payload=makeReport(rows);
   await putReport(token,payload);notify('');if(inPlace)location.replace(address);return true;
  }catch(error){console.error('Plot report failed:',error);if(target&&!target.closed)target.close();notify(error.message||'The report could not be created.');return false;}
 }
 async function sharedReport(codes){
  const busy=document.createElement('div');busy.id='shared-report-loading';busy.innerHTML='<img src="./brand/amaravati-logo.webp" alt="Amaravati"><p>Preparing plot report…</p>';document.body.append(busy);
  try{const rows=(await facts(codes)).filter(Boolean);if(!rows.length)throw Error('Plot not found.');
   const to=projects.find(p=>p.id===comparisonDestination);if(to){const trips=await request('routes',rows.map(r=>({key:r.code,from:{name:r.code,point:r.point},to:{name:to.name,point:to.point}})));routeResults=Object.fromEntries(trips.map(r=>[r.key,r]));}
   await getReportReady?.();if(!await printReport(rows,{sameTab:true}))throw Error($('#plot-tools-status').textContent||'Could not open the report.');
  }catch(e){busy.remove();open('compare');notify(e.message);}
 }
 $('#close-plot-workspace').onclick=()=>showPanel();$('#clear-plot-highlights').onclick=()=>setOverlay({});$('#plot-workspace-tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>open(b.dataset.tab));updateCounts();
 const params=new URLSearchParams(location.search),shared=(params.get('plots')||'').split(',').filter(c=>/^[A-Z0-9-]{3,80}$/.test(c)).slice(0,4);if(shared.length){compare=shared;Promise.resolve().then(async()=>{await getReportReady?.();return params.get('plotTool')==='report'?sharedReport(shared):shared.length===1&&params.get('plotTool')==='saved'?openExplorer(shared[0]):open('compare',{focus:true});});}
 // Use the same facts, results, comparison and export renderers as the regular
 // panels. Keep the demonstration shortlist entirely in memory.
 function beginTour(){
  const previous={active,activeFacts,tab,renderedTab,compare,saved,comparisonDestination,routeResults,frameComparison};
  const nodes=[...content.childNodes],details=[...factsRoot.childNodes];
  const messages=['#plot-tools-status','#explorer-tools-status'].map(id=>[$(id),$(id).textContent]);
  const codes=['6-344-2144-26-B2','6-352-1698-32-C5'];
  let alive=true,rows,report,trips;
  const to=projects.find(p=>p.id==='quantum-centre');
  const clear=()=>{
   ++renderToken;++searchToken;++selectedToken;++nearToken;++compareToken;
   content.replaceChildren();factsRoot.replaceChildren();notify('');
  };
  clear();saved=[];compare=[];routeResults={};comparisonDestination=null;
  const load=async()=>{
   rows??=await facts(codes);
   if(!rows.every(Boolean))throw Error('Sample plots unavailable');
   return rows;
  };
  async function distances(){
   trips??=request('routes',rows.map(r=>({key:r.code,from:{name:r.code,point:r.point},to:{name:to.name,point:to.point}}))).catch(e=>{trips=null;throw e;});
   const values=await trips;
   if(!alive)return;
   routeResults=Object.fromEntries(values.map(r=>[r.key,r]));comparisonDestination=to.id;
  }
  function workspace(value){
   tab=renderedTab=value;showPanel('plot-workspace');updateTabs();panel.scrollTop=0;
  }
  return {load,to,clear,
   address(point){active=point;activeFacts=rows[0];saved=[];renderFacts();},
   async find(){
    workspace('find');await renderFind();
    const form=$('#find-plots-form');
    if(!alive||!form)return;
    form.elements.minArea.value=250;form.elements.maxArea.value=500;
    form.elements.village.value=rows[0].village;
    if(!form.elements.village.value)form.elements.village.value='';
   },
   roads(){workspace('roads');return renderRoads();},
   saved(){
    workspace('saved');compare=[...codes];
    saved=codes.map((code,i)=>({code,note:i?'':'Visit this weekend',price:null}));renderSaved(rows);
   },
   compare(single=false){
    workspace('compare');saved=[];frameComparison=true;renderCompare(single?rows.slice(0,1):rows);
    if(single)$('#compare-add-code').value=codes[1];
   },
   distances,
   share(){return share(codes,'compare',true);},
   report(){return report??=makeReport(rows);},
   close(){
    alive=false;clear();
    ({active,activeFacts,tab,renderedTab,compare,saved,comparisonDestination,routeResults,frameComparison}=previous);
    content.replaceChildren(...nodes);factsRoot.replaceChildren(...details);updateTabs();
    for(const [el,value] of messages)el.textContent=value;
    if(active?.rings&&!activeFacts)select(active);
   }
  };
 }
 return{beginTour,select,open,dispose(){clearTimeout(idleTimer);worker?.terminate();}};
}
