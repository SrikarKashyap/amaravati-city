import * as T from 'three';

export function contextMaterials(){
 const colors=['#287eaa','#aaa99e','#555a5b','#878e91','#a5bac5','#365968','#cc4545','#268bc0','#328a61','#e8c04a','#d3cdb5','#a9a896','#8b9b73'];
 const materials=colors.map((color,i)=>new T.MeshStandardMaterial({color,roughness:i===0?.35:i===3?.4:.82,metalness:i===3?.5:0,side:T.DoubleSide}));
 materials[0].onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vWaterWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWaterWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader='varying vec3 vWaterWorld;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat ripple=sin(vWaterWorld.x*.12+vWaterWorld.z*.7+sin(vWaterWorld.x*.05));diffuseColor.rgb *= .98 + ripple*.018;');
 };materials[0].customProgramCacheKey=()=> 'mapped-blue-water-v1';
 for(const material of materials.slice(10)){
  material.roughness=.98;
  material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vBedWorld;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBedWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vBedWorld;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec2 p=floor(vBedWorld.xz*3.0);float grain=fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);float bed=sin(vBedWorld.x*.009+vBedWorld.z*.017)+sin(vBedWorld.x*.023-vBedWorld.z*.006);diffuseColor.rgb*=.98+grain*.04+bed*.012;');
  };material.customProgramCacheKey=()=> 'observed-riverbed-v1';
 }
 return materials;
}

export async function addContext(meta,group,materials,{labels=true}={}){
 for(const [x,z,y,height,width,length,yaw,kind] of meta.metroAccess||[]){
  const root=new T.Group();root.position.set(x,y,z);root.rotation.y=yaw;
  const part=(a,b,c,w,h,d,m)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),materials[m]);mesh.position.set(a,b+h/2,c);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)};
  if(kind==='stairs'){const steps=Math.min(70,Math.ceil(height/.22));for(let i=0;i<steps;i++)part(-length/2+(i+.5)*length/steps,0,0,length/steps,(i+1)*height/steps,width,1);for(const side of [-1,1])part(0,height*.5,side*width/2,length,.7,.1,3)}
  else {part(0,0,0,Math.min(3,length),height,width,5);for(const a of [-1,1])for(const b of [-1,1])part(a*Math.min(3,length)/2,0,b*width/2,.16,height,.16,1);part(0,height,0,Math.min(3,length)+.3,.25,width+.3,1)}
  group.add(root);
 }
 if(!meta.contextGzip)return {water:0,metro:0,stations:0};
 const bytes=Uint8Array.from(atob(meta.contextGzip),c=>c.charCodeAt(0));
 const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();delete meta.contextGzip;
 let water=0,metro=0;
 data.groups.forEach((points,i)=>{if(!points.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();const mesh=new T.Mesh(g,materials[i]);mesh.receiveShadow=i!==0;mesh.castShadow=i>0&&i<10;mesh.userData.contextKind=i===0?'water':i>=10?'riverbed':'metro';group.add(mesh);if(i===0)water+=points.length/9;else if(i<10)metro+=points.length/9});
 if(labels)for(const p of data.labels){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');ctx.font='600 36px system-ui';canvas.width=Math.ceil(ctx.measureText(p.name).width)+52;canvas.height=76;
  ctx.fillStyle={red:'#a82f35',blue:'#17678b',green:'#246c48'}[p.line]||'#294a42';ctx.beginPath();ctx.roundRect(0,0,canvas.width,76,12);ctx.fill();ctx.fillStyle='#fff';ctx.font='600 36px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.name,canvas.width/2,38);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const material=new T.SpriteMaterial({map:texture,depthTest:true,depthWrite:false});const sprite=new T.Sprite(material);sprite.position.set(p.x,p.y,p.z);sprite.scale.set(Math.min(54,canvas.width/11),6.9,1);sprite.userData.ownedMaterial=true;group.add(sprite);
 }
 return {water,metro,stations:data.labels.length};
}
