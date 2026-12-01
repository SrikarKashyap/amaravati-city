import * as T from 'three';
// Painted plaster colours, mixed with common cream and neutral exteriors.
export const BUILDING_PALETTE=['#e7e4dc','#e3dfd5','#dddcd5','#e5e5df','#d5d6d1','#ede7db','#e8e5de','#dfded7','#d9b4c0','#b2cadf','#b8d0be','#c6b9d6','#dfd09d','#ddbea9','#afcacc','#c5d2aa','#cba9b9','#b6c1db','#d6c5d5','#bed3ce','#e0d6b4','#c8d4df','#d5c0cb','#c4d3b9'];
const colours=BUILDING_PALETTE.map(c=>new T.Color(c));
export function buildingColour(meta,box){let h=2166136261;const key=`${(meta.x+box[0]).toFixed(2)}:${(meta.z+box[2]).toFixed(2)}`;for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);const seed=h>>>0;return seed%5===0?colours[8+((seed>>>8)%(colours.length-8))]:colours[(seed>>>8)%8];}
export function colourBuildingGeometry(geometry,head,floats,meta){
 const coloursArray=new Float32Array(floats.length/8*3).fill(1),cells=new Map(),step=32;
 head.collisions.forEach((c,i)=>{let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;for(const [x,z] of c.p){minX=Math.min(minX,x);minZ=Math.min(minZ,z);maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z)}for(let x=Math.floor((minX-.1)/step);x<=Math.floor((maxX+.1)/step);x++)for(let z=Math.floor((minZ-.1)/step);z<=Math.floor((maxZ+.1)/step);z++){const k=x+':'+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(i)}});
 function inside(x,z,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz,t=len?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/len)):0;if(Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<.015)return true;if((b[1]>z)!==(a[1]>z)&&x<(a[0]-b[0])*(z-b[1])/(a[1]-b[1])+b[0])yes=!yes}return yes}
 let matched=0,total=0;
 for(const [material,start,count] of head.groups){if(material>7)continue;for(let v=start;v<start+count;v+=3){total++;const k=v*8,x=(floats[k]+floats[k+8]+floats[k+16])/3-floats[k+3]*.04,z=(floats[k+2]+floats[k+10]+floats[k+18])/3-floats[k+5]*.04;const candidates=cells.get(Math.floor(x/step)+':'+Math.floor(z/step))||[];let found=candidates.find(i=>inside(x,z,head.collisions[i].p)&&!head.collisions[i].holes.some(p=>inside(x,z,p)));if(found===undefined){const xx=x+floats[k+3]*.04,zz=z+floats[k+5]*.04;found=candidates.find(i=>inside(xx,zz,head.collisions[i].p))}if(found===undefined||!meta.boxes[found])continue;matched++;const c=buildingColour(meta,meta.boxes[found]);for(let j=0;j<3;j++){const offset=(v+j)*3;coloursArray[offset]=c.r;coloursArray[offset+1]=c.g;coloursArray[offset+2]=c.b}}}
 geometry.setAttribute('color',new T.BufferAttribute(coloursArray,3));return {matched,total};
}
export function paintFacadeMaterial(material){material.vertexColors=true;material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
 float plasterLight=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 float plasterMask=smoothstep(.12,.5,plasterLight);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(plasterLight)*vColor.rgb,plasterMask);
 #endif`)};material.customProgramCacheKey=()=> 'city-building-paint-v1';material.needsUpdate=true;}

export function neutralDistantRoofs(material){const roof=new T.Color('#bab8ac');material.onBeforeCompile=shader=>{shader.vertexShader='varying float vRoofFace;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoofFace=abs(normal.y);');shader.fragmentShader='varying float vRoofFace;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(${roof.r},${roof.g},${roof.b}),step(.5,vRoofFace));`)};material.customProgramCacheKey=()=> 'neutral-distant-roofs-v1';}
