// Touch equivalent of a context click; panning and pinching never inspect a plot.
export function installLongPress({target,onHold,enabled=()=>true,delay=550,setTimer=setTimeout,clearTimer=clearTimeout,now=()=>performance.now()}){
 const pointers=new Set();let start=null,timer=null,suppressedUntil=0;
 const clear=()=>{clearTimer(timer);timer=null;start=null;};
 const down=e=>{if(e.button!==0||!['touch','pen','mouse'].includes(e.pointerType))return;pointers.add(e.pointerId);clear();if(pointers.size!==1||!enabled())return;start={id:e.pointerId,clientX:e.clientX,clientY:e.clientY};timer=setTimer(()=>{const point=start;if(!point||pointers.size!==1||!enabled())return;clear();suppressedUntil=now()+1200;onHold(point);},delay);};
 const move=e=>{if(start&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>8)clear();};
 const up=e=>{pointers.delete(e.pointerId);clear();};
 const click=e=>{if(now()<suppressedUntil){e.preventDefault();e.stopImmediatePropagation();}};
 for(const [event,handler]of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['click',click]])target.addEventListener(event,handler,true);
 return {get suppressed(){return now()<suppressedUntil;},cancel(){clear();pointers.clear();},dispose(){clear();for(const [event,handler]of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['click',click]])target.removeEventListener(event,handler,true);}};
}
