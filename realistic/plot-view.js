import {fitRouteOverview} from './route-core.js';

// Fit every boundary into the unobstructed map, beside/before the open data panel.
export function fitPlotView(points,{width,height,fov=56,panel=null,ground=0,minDistance=350}){
 const rect={left:20,top:110,right:width-20,bottom:height-100};
 if(panel){if(panel.left>width*.35)rect.right=Math.min(rect.right,panel.left-20);else rect.bottom=Math.min(rect.bottom,panel.top-20);}
 const w=Math.max(120,rect.right-rect.left),h=Math.max(120,rect.bottom-rect.top),tan=Math.tan(fov*Math.PI/360),virtualFov=2*Math.atan(tan*h/height)*180/Math.PI;
 const view=fitRouteOverview(points,w/h,virtualFov,minDistance),target=[view.target[0],ground,view.target[1]],position=[view.position[0],view.position[1]+ground,view.position[2]],d=position.map((v,i)=>(v-target[i])/view.distance),horizontal=Math.hypot(d[0],d[2]),right=[d[2]/horizontal,0,-d[0]/horizontal],up=[-d[1]*d[0]/horizontal,horizontal,-d[1]*d[2]/horizontal];
 const sx=((rect.left+w/2)/width-.5)*2*view.distance*tan*width/height,sy=((rect.top+h/2)/height-.5)*2*view.distance*tan;
 const offset=right.map((v,i)=>-v*sx+up[i]*sy);
 return {...view,position:position.map((v,i)=>v+offset[i]),target:target.map((v,i)=>v+offset[i]),rect};
}
