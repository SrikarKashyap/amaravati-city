import {installLongPress} from './long-press.js';
import {pointInGISPolygon} from './address-map.js';
import {findLanding} from './walk-surface.js';

// Only the clicked 500 m GIS cell is downloaded; no city-wide plot index at startup.
export function createPlotPicker({loadJSON,loadGzip}){
 let manifestPromise;const cells=new Map();
 return async point=>{
  if(!Array.isArray(point)||!point.every(Number.isFinite))return null;
  manifestPromise??=loadJSON('./data/plot-map/manifest.json').then(m=>({...m,keys:new Set(m.tiles)})).catch(e=>{manifestPromise=null;throw e;});
  const manifest=await manifestPromise,cell=manifest.cellM||500,key=Math.floor(point[0]/cell)+'_'+Math.floor(point[1]/cell);
  if(!manifest.keys.has(key))return null;
  if(!cells.has(key)){
   if(cells.size>=12)cells.delete(cells.keys().next().value);
   cells.set(key,loadGzip('./data/plot-map/'+key+'.json.gz').catch(e=>{cells.delete(key);throw e;}));
  }
  const record=(await cells.get(key)).find(r=>pointInGISPolygon(point,r[1]));
  return record?{name:record[0],point:[...point],rings:record[1],village:record[2],category:record[3],area:record[4]}:null;
 };
}

export function installPlotContext({T,canvas,camera,city,onInspect,enabled=()=>true}){
 const ray=new T.Raycaster(),pointer=new T.Vector2(),prompt=globalThis.document?.querySelector('#plot-pick-prompt');
 let start=null,moved=false,pick=null,onCancel=null;const pointers=new Set();
 function groundPoint(e){const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);ray.setFromCamera(pointer,camera);return findLanding(ray.ray,city,()=>false);}
 function cancel(){hold?.cancel();pick=null;onCancel=null;start=null;moved=false;pointers.clear();if(prompt)prompt.hidden=true;canvas.style&&(canvas.style.cursor='');globalThis.document?.body.classList.remove('choosing-plot');}
 const down=e=>{
  if(e.button===2){start=[e.clientX,e.clientY];moved=false;}
  else if(pick&&e.button===0){pointers.add(e.pointerId);if(pointers.size>1)moved=true;else{start=[e.clientX,e.clientY];moved=false;}}
 };
 const move=e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>8)moved=true;};
 const up=e=>{
  const tap=pick&&e.button===0&&pointers.size===1&&start&&!moved&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<=8;
  pointers.delete(e.pointerId);if(!tap)return;const point=groundPoint(e);if(!point)return;const callback=pick;cancel();callback(point);
 };
 const context=e=>{e.preventDefault();if(hold.suppressed||!enabled()||moved)return;const point=groundPoint(e);if(point){const callback=pick||onInspect;cancel();callback(point);}};
 const pointerCancel=e=>{pointers.delete(e.pointerId);start=null;moved=true;};
 const hold=installLongPress({target:canvas,enabled:()=>enabled()&&!pick,onHold:e=>{const point=groundPoint(e);if(point){cancel();onInspect(point);}}});
 const key=e=>{if(e.key==='Escape'&&pick){const callback=onCancel;cancel();callback?.();}};
 const cancelButton=globalThis.document?.querySelector('#cancel-plot-pick');if(cancelButton)cancelButton.onclick=()=>{const callback=onCancel;cancel();callback?.();};
 canvas.addEventListener('pointerdown',down,{capture:true});canvas.addEventListener('pointermove',move,{capture:true});canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',pointerCancel);canvas.addEventListener('contextmenu',context);globalThis.addEventListener?.('keydown',key);
 return{get active(){return !!pick;},start(callback,cancelled){cancel();pick=callback;onCancel=cancelled;if(prompt)prompt.hidden=false;canvas.style&&(canvas.style.cursor='crosshair');globalThis.document?.body.classList.add('choosing-plot');},cancel,dispose(){cancel();hold.dispose();canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move,true);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',pointerCancel);canvas.removeEventListener('contextmenu',context);globalThis.removeEventListener?.('keydown',key);}};
}
