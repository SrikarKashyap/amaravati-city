export function installCityGuide({initialDistrict,themeVenues,details,data,groups,camera,controls,city,showPanel,focus,setMode}){
 const $=s=>document.querySelector(s),content=$('#guide-content');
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
 const intro=document.createElement('p');intro.className='guide-intro';intro.textContent='Explore the capital through its nine economic themes.';content.append(intro);
 for(const d of data.districts){const info=themes[d.id]||themes[d.id.replace('electronic-','electronics-')];if(!info)continue;
  const card=document.createElement('article');card.className='district-card';card.style.setProperty('--district-color',d.color);
  const button=document.createElement('button');button.className='district-view';const title=document.createElement('strong'),type=document.createElement('small');title.textContent=info[0];type.textContent=info[1];button.append(title,type);
  button.onclick=()=>{showPanel();setMode('orbit');const venues=themeVenues.byDistrict(d.id),cx=venues.length?venues.reduce((n,r)=>n+r.group.position.x,0)/venues.length:d.e,cz=venues.length?venues.reduce((n,r)=>n+r.group.position.z,0)/venues.length:d.s,extent=venues.length?Math.max(...venues.map(r=>Math.hypot(r.group.position.x-cx,r.group.position.z-cz)+(r.radius||100))):1200,range=Math.max(1000,extent*1.65),y=city.ground(cx,cz)||0;camera.position.set(cx+range*.85,y+range*.85,cz+range);controls.target.set(cx,y,cz);controls.update();const u=new URL(location.href);u.searchParams.set('district',d.id);u.searchParams.delete('site');u.searchParams.delete('view');history.replaceState(null,'',u);document.querySelector('#arrival .eyebrow').textContent='CITY DISTRICT';document.querySelector('#arrival-name').textContent=info[0];document.querySelector('#arrival-note').textContent=info[1];};
  const p=document.createElement('p');p.textContent=info[2];card.append(button,p);
  const destinations=document.createElement('div');destinations.className='guide-destinations';const nearby=[...themeVenues.byDistrict(d.id),...(d.id==='knowledge-city'?groups.filter(r=>/vit-|srm-|amrita|nid-ap|bits|quantum/.test(r.site.id)):[])];for(const r of nearby){const b=document.createElement('button');b.textContent=r.site.name;b.onclick=()=>details(r);destinations.append(b);}card.append(destinations);
  content.append(card);
 }
 const documents=document.createElement('section');documents.className='guide-documents';const h=document.createElement('h3');h.textContent='Planning & investment';const p=document.createElement('p');p.textContent='Explore APCRDA’s sector opportunities, city strategy and university prospectus.';documents.append(h,p,
  link('Investment opportunities · APCRDA','https://crda.ap.gov.in/apcrdav2/Views/economicdevelopmentHome.aspx'),
  link('City development presentation · 2017','https://crda.ap.gov.in/apcrdacommuni/media/apcrdadocs/Amaravati%20Status%20Report%20by%20Commissioner%20APCRDA.pdf'),
  link('University investment prospectus · 2016','https://crda.ap.gov.in/APCRDACOMMUNI/Media/EconomicDevelopment/01-EOI_Universities_Amaravati-APCRDA_uploaded.pdf'),
  link('City master plans · APCRDA','https://crda.ap.gov.in/APCRDAV2/Views/AmaravatiMasterPlans.aspx'));
 content.append(documents);
 $('#open-guide').onclick=()=>{showPanel($('#city-guide').hidden?'city-guide':null);$('#open-guide').setAttribute('aria-expanded',String(!$('#city-guide').hidden));};$('#close-guide').onclick=()=>showPanel();
 const initial=initialDistrict;if(initial){const index=data.districts.findIndex(d=>d.id===initial);if(index>=0)content.querySelectorAll('.district-view')[index]?.click();}
}
