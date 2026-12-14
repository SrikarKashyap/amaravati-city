export function installMobilePanels(panelIds){
 const query=matchMedia('(max-width:760px), (max-width:1100px) and (max-height:600px), (max-width:1100px) and (pointer:coarse)');let active=null;
 const setExpanded=(panel,value)=>{panel.dataset.expanded=String(value);const grip=panel.querySelector('.panel-grip');grip.setAttribute('aria-expanded',String(value));grip.setAttribute('aria-label',value?'Collapse panel':'Expand panel');};
 for(const id of panelIds){const panel=document.getElementById(id),grip=document.createElement('button');grip.type='button';grip.className='panel-grip';grip.innerHTML='<svg viewBox="0 0 24 12" aria-hidden="true"><path d="m5 9 7-6 7 6"/></svg>';panel.prepend(grip);setExpanded(panel,false);let start=0,dragged=false;
  grip.addEventListener('pointerdown',e=>{start=e.clientY;dragged=false;grip.setPointerCapture(e.pointerId);});grip.addEventListener('pointerup',e=>{const dy=e.clientY-start;if(Math.abs(dy)>25){dragged=true;setExpanded(panel,dy<0);}});grip.addEventListener('click',()=>{if(dragged){dragged=false;return;}setExpanded(panel,panel.dataset.expanded!=='true');});
 }
 const viewport=()=>{
  const v=globalThis.visualViewport,height=v?.height||innerHeight,top=v?.offsetTop||0;
  const inset=Math.max(0,innerHeight-height-top);
  const field=document.activeElement,typing=field?.matches('textarea,select,input:not([type=checkbox],[type=range])');
  const keyboard=query.matches&&typing&&innerHeight-height>95;
  const style=document.documentElement.style;
  style.setProperty('--keyboard-inset',inset+'px');
  style.setProperty('--viewport-top',top+'px');
  style.setProperty('--panel-room',Math.max(122,height-(keyboard?10:74))+'px');
  document.body.classList.toggle('keyboard-open',!!keyboard);
  if(keyboard&&field.closest('.panel'))requestAnimationFrame(()=>{
   if(document.activeElement!==field)return;
   const panel=field.closest('.panel'),r=field.getBoundingClientRect(),b=panel.getBoundingClientRect();
   const head=panel.querySelector('.panel-head,.navigation-head')?.getBoundingClientRect().bottom||b.top;
   if(r.bottom>b.bottom-8)panel.scrollTop+=r.bottom-b.bottom+8;
   else if(r.top<head+5)panel.scrollTop+=r.top-head-5;
  });
 };
 globalThis.visualViewport?.addEventListener('scroll',viewport);
 globalThis.visualViewport?.addEventListener('resize',viewport);addEventListener('resize',viewport);document.addEventListener('focusin',viewport);document.addEventListener('focusout',()=>requestAnimationFrame(viewport));viewport();
 const footer=document.getElementById('maker-credit'),credit=document.createElement('div');credit.className='mobile-credit';for(const link of footer.querySelectorAll('a'))credit.append(link.cloneNode(true));const feedback=document.createElement('button');feedback.textContent='Feedback';feedback.type='button';feedback.onclick=()=>document.getElementById('open-feedback').click();credit.append(feedback);document.getElementById('environment').append(credit);
 return {open(id){if(id!==active){if(id)setExpanded(document.getElementById(id),false);active=id;}viewport();}};
}
