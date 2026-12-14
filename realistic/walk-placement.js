import {findLanding} from './walk-surface.js';

export function installWalkPlacement({T,scene,camera,canvas,city,controls,ground,blocked,onPrepare,onLand}){
 const prompt=document.querySelector('#landing-prompt'),status=document.querySelector('#landing-status');
 const ray=new T.Raycaster(),pointer=new T.Vector2(),ring=new T.Mesh(new T.RingGeometry(1.4,1.8,48),new T.MeshBasicMaterial({color:0xbfe29b,depthTest:false,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.visible=false;ring.renderOrder=100;scene.add(ring);
 let active=false,start=null,landing=null,lastMove=0,moved=false;const pointers=new Set();
 function cancel(){pointers.clear();start=null;moved=false;active=false;ring.visible=false;landing=null;prompt.hidden=true;canvas.style.cursor='';document.body.classList.remove('choosing-walk');controls.enableRotate=true;}
 function point(e){pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(pointer,camera);landing=findLanding(ray.ray,city,blocked);ring.visible=!!landing;
  if(landing){const [x,z]=landing;ring.position.set(x,ground(x,z)+.4,z);ring.scale.setScalar(Math.max(1,camera.position.distanceTo(ring.position)/350));}
  canvas.style.cursor=landing?'crosshair':'not-allowed';status.textContent=landing?'Land here':'Blocked';
 }
 canvas.addEventListener('pointerdown',e=>{if(e.button===0&&active){if(!pointers.size){start=[e.clientX,e.clientY];moved=false;}pointers.add(e.pointerId);if(pointers.size>1)moved=true;if(pointers.size===1)point(e);}},{capture:true});
 canvas.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>8)moved=true;if(active&&performance.now()-lastMove>45){lastMove=performance.now();point(e);}});
 canvas.addEventListener('pointerup',e=>{if(e.button!==0||!active)return;const tap=start&&!moved&&pointers.size===1&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<8;pointers.delete(e.pointerId);if(!pointers.size)start=null;if(tap){point(e);if(landing){const [x,z]=landing;cancel();onLand(x,z);}}});
 canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);start=null;moved=true;});
 document.querySelector('#cancel-landing').onclick=cancel;
 return{get active(){return active},cancel,start(){cancel();onPrepare();active=true;prompt.hidden=false;document.body.classList.add('choosing-walk');controls.enableRotate=false;canvas.style.cursor='crosshair';status.textContent='Pick a landing spot';}};
}
