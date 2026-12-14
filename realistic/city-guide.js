export function installCityGuide({initialDistrict,themeVenues,details,data,groups,camera,controls,city,showPanel,focus,setMode,districtViews={},presentationViews=[],onView=()=>{}}){
 const $=s=>document.querySelector(s),content=$('#guide-content'),districtButtons=new Map(),destinationButtons=new Map();
 const views=document.createElement('section');views.className='presentation-views';views.setAttribute('aria-label','Featured views');for(const view of presentationViews){const button=document.createElement('button');button.textContent=view.name;button.onclick=()=>onView(view);views.append(button);}content.append(views);
 const themes={
  'government-city':['Government City','Public administration','Assembly, Secretariat and state administration.'],
  'justice-city':['Justice City','Law & public institutions','Courts, legal education and support services.'],
  'finance-city':['Finance City','Business & finance','Banking, financial services and the waterfront business district.'],
  'knowledge-city':['Knowledge City','Education & research','Universities, research institutions and incubation centres.'],
  'health-city':['Health City','Healthcare & wellness','Hospitals, medical education and wellness.'],
  'sports-city':['Sports City','Sport & recreation','Stadiums, academies and aquatic facilities.'],
  'media-city':['Media & Cultural City','Culture & creative industries','Media, production, publishing and cultural destinations.'],
  'electronics-city':['Electronics City','Technology & industry','Technology campuses, testing and electronics.'],
  'tourism-city':['Tourism City','Riverfront & hospitality','Riverfront destinations, heritage, hotels and recreation.']
 };
 function link(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener';return a;}

 for(const d of data.districts){const info=themes[d.id]||themes[d.id.replace('electronic-','electronics-')];if(!info)continue;
  const card=document.createElement('article');card.className='district-card';card.style.setProperty('--district-color',d.color);
  const button=document.createElement('button');button.className='district-view';const title=document.createElement('strong'),type=document.createElement('small');title.textContent=info[0];type.textContent=info[1];button.append(title);
  button.onclick=()=>{showPanel.map();setMode('orbit');const venues=themeVenues.byDistrict(d.id),view=districtViews[d.id],cx=view?.x??(venues.length?venues.reduce((n,r)=>n+r.group.position.x,0)/venues.length:d.e),cz=view?.z??(venues.length?venues.reduce((n,r)=>n+r.group.position.z,0)/venues.length:d.s),extent=venues.length?Math.max(...venues.map(r=>Math.hypot(r.group.position.x-cx,r.group.position.z-cz)+(r.radius||100))):1200,range=view?.range||Math.max(1000,extent*1.65),y=city.ground(cx,cz)||0;camera.position.set(cx+range*(view?.offsetX??.85),y+range*(view?.elevation??.85),cz+range*(view?.offsetZ??1));controls.target.set(cx,y,cz);controls.update();const u=new URL(location.href);u.searchParams.set('district',d.id);u.searchParams.delete('site');u.searchParams.delete('view');history.replaceState(null,'',u);};
  districtButtons.set(d.id,button);
  const p=document.createElement('p');p.textContent=info[2];card.append(button,p);
  const destinations=document.createElement('div');destinations.className='guide-destinations';const nearby=[...groups.filter(r=>r.site.kind!=='district-amenity'&&(r.site.district===d.id||d.id==='knowledge-city'&&/vit-|srm-|amrita|nid-ap|bits|quantum/.test(r.site.id))),...themeVenues.byDistrict(d.id)];for(const r of nearby){const b=document.createElement('button');b.textContent=r.site.name;b.onclick=()=>details(r);destinationButtons.set(b,r);destinations.append(b);}card.append(destinations);
  content.append(card);
 }
 const documents=document.createElement('section');documents.className='guide-documents';const h=document.createElement('h3');h.textContent='Planning & investment';const p=document.createElement('p');p.textContent='Explore APCRDA’s sector opportunities, city strategy and university prospectus.';documents.append(h,
  link('Land, infrastructure & investment · APIIC 2026','https://apiic.in/wp-content/uploads/2026/11/Land-Infrastructure-Investment-The-APIIC-Advantage.pdf'),
  link('Investment opportunities · APCRDA','https://crda.ap.gov.in/apcrdav2/Views/economicdevelopmentHome.aspx'),
  link('City development presentation · 2017','https://crda.ap.gov.in/apcrdacommuni/media/apcrdadocs/Amaravati%20Status%20Report%20by%20Commissioner%20APCRDA.pdf'),
  link('University investment prospectus · 2016','https://crda.ap.gov.in/APCRDACOMMUNI/Media/EconomicDevelopment/01-EOI_Universities_Amaravati-APCRDA_uploaded.pdf'),
  link('City master plans · APCRDA','https://crda.ap.gov.in/APCRDAV2/Views/AmaravatiMasterPlans.aspx'));
 content.append(documents);
 $('#open-guide').onclick=()=>{showPanel($('#city-guide').hidden?'city-guide':null);$('#open-guide').setAttribute('aria-expanded',String(!$('#city-guide').hidden));};$('#close-guide').onclick=()=>showPanel();
 const openDistrict=id=>districtButtons.get(id)?.click();
 const initial=initialDistrict;if(initial){const index=data.districts.findIndex(d=>d.id===initial);if(index>=0)content.querySelectorAll('.district-view')[index]?.click();}
 return {openDistrict,setFilter(predicate){for(const[button,record]of destinationButtons)button.hidden=!predicate(record);}};
}
