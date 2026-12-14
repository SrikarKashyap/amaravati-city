// Contextual navigation only: retain live forms/results rather than rebuilding them on Back.
export function createFlowStack(){
 let frames=[];
 return {get length(){return frames.length;},get top(){return frames.at(-1);},push(frame){frames.push(frame);if(frames.length>12)frames.shift();},pop(){return frames.pop();},clear(){frames=[];}};
}
export function installFlowNavigation({panelIds,show,readView=()=>null,restoreView=()=>{},externalReturn=null,document:doc=document}){
 const stack=createFlowStack(),panels=panelIds.map(id=>doc.getElementById(id)),backs=new Map(),captures=new Map();let current=null,returnFocus=null,clickFrame=null;
 const names={'projects':'projects','building-info':'building','environment':'settings','city-guide':'city guide','navigation':'directions','address-explorer':'address','feedback':'feedback'};
 const name=id=>id==='plot-workspace'?({'compare':'comparison','find':'plot search','saved':'saved plots','roads':'roads'}[doc.querySelector('#plot-workspace-tabs [aria-pressed=true]')?.dataset.tab]||'plot tools'):names[id]||'previous view';
 const map=doc.createElement('button');map.id='flow-map-return';map.hidden=true;doc.body.append(map);
 for(const panel of panels){const head=panel.querySelector('.panel-head,.navigation-head');if(!head)continue;const back=doc.createElement('button');back.type='button';back.className='flow-back';back.hidden=true;back.textContent='←';back.onclick=()=>api.back();head.prepend(back);backs.set(panel.id,back);}
 function snapshot(){const panel=doc.getElementById(current);return {id:current,label:name(current),scroll:panel.scrollTop,expanded:panel.dataset.expanded,focus:doc.activeElement,view:readView(),restore:captures.get(current)?.()};}
 function draw(){doc.body.dataset.flowPanel=current||'map';doc.body.dataset.flowParent=stack.top?.id||'';const frame=stack.top,label=frame?'Back to '+frame.label:externalReturn?.label||'';map.textContent='← '+label;map.hidden=!!current||(!frame&&!externalReturn);map.setAttribute('aria-label',label);for(const[id,b]of backs){b.hidden=id!==current||!frame;b.setAttribute('aria-label',label);b.title=label;}}
 function present(id){current=id;show(id);draw();}
 const roots='#open-projects,#open-guide,#open-settings,#open-navigation,#open-address-explorer,#home,button[data-mode]';
 const rootClick=e=>{clickFrame=null;if(e.target.closest?.(roots)){stack.clear();current=null;draw();return;}if(current&&e.target.closest?.('.panel')?.id===current)clickFrame=snapshot();};
 const entry=()=>clickFrame?.id===current?clickFrame:snapshot();doc.addEventListener('click',rootClick,true);
 const api={
  suspend(){
   const previous=current,trigger=returnFocus,frames=[];
   while(stack.length)frames.unshift(stack.pop());
   const panel=previous&&doc.getElementById(previous),scroll=panel?.scrollTop,expanded=panel?.dataset.expanded;
   current=null;
   return ()=>{
    stack.clear();frames.forEach(f=>stack.push(f));returnFocus=trigger;clickFrame=null;present(previous);
    if(panel){
     if(expanded==='true'&&panel.dataset.expanded!=='true')panel.querySelector('.panel-grip')?.click();
     panel.scrollTop=scroll;
    }
   };
  },
  show(id=null){if(!id){stack.clear();const trigger=returnFocus;present(null);if(trigger?.isConnected&&!trigger.closest('.panel'))trigger.focus({preventScroll:true});return;}if(id!==current){if(current)stack.push(entry());returnFocus=doc.activeElement;}present(id);},
  map(){if(current)stack.push(entry());present(null);},
  back(){const frame=stack.pop();doc.body.dataset.flowReturned=frame?.id||'';if(!frame)return false;frame.restore?.();present(frame.id);restoreView(frame.view,frame.id);const panel=doc.getElementById(frame.id);if(frame.expanded!==undefined){panel.dataset.expanded=frame.expanded;const grip=panel.querySelector('.panel-grip');grip?.setAttribute('aria-expanded',frame.expanded);grip?.setAttribute('aria-label',frame.expanded==='true'?'Collapse panel':'Expand panel');}panel.scrollTop=frame.scroll;if(frame.focus?.isConnected&&panel.contains(frame.focus))frame.focus.focus({preventScroll:true});else backs.get(frame.id)?.focus({preventScroll:true});return true;},
  register(id,capture){captures.set(id,capture);},checkpoint(restore){if(current)stack.push({...entry(),restore});draw();},reset(){stack.clear();draw();},get current(){return current;},get canBack(){return stack.length>0;},
  dispose(){doc.removeEventListener('click',rootClick,true);map.remove();for(const b of backs.values())b.remove();}
 };map.onclick=()=>{if(!api.back())externalReturn?.open();};draw();return api;
}
