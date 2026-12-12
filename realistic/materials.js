import * as T from 'three';
import {HDRLoader} from 'three/addons/HDRLoader.js';

export async function createMaterials(renderer,scene,{mobile=false}={}){
 const loader=new T.TextureLoader(),max=Math.min(mobile?2:8,renderer.capabilities.getMaxAnisotropy()),assetRoot=mobile?'./realistic-assets/mobile/':'./realistic-assets/';
 const tex=async(name,color=false)=>{const t=await loader.loadAsync(assetRoot+name+'.webp'+(name.startsWith('asphalt-')?'?v=photo-roads-1':''));if(color)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=max;return t};
 const leafTask=tex('leaf-single',true),roadTask=Promise.all(['road-atlas.png?v=citywide2','regional-road-atlas.png?v=citywide2'].map(n=>loader.loadAsync(assetRoot+n))),envTask=mobile?null:new HDRLoader().loadAsync('./realistic-assets/daylight-1k.hdr');
 const maps={};await Promise.all(['grass','concrete','paving','asphalt','bark'].map(async n=>{maps[n]=await Promise.all(mobile&&n!=='asphalt'?[tex(n+'-color',true)]:[tex(n+'-color',true),tex(n+'-normal')])}));
 const pbr=(name,color,repeat=1)=>{const map=maps[name][0].clone(),normalMap=maps[name][1]?.clone()||null;map.repeat.setScalar(repeat);map.needsUpdate=true;if(normalMap){normalMap.repeat.setScalar(repeat);normalMap.needsUpdate=true;}return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.4,.4),color,roughness:.88})};
 const m={
  concrete:pbr('concrete',0xeeeae0),stone:pbr('paving',0xd9d5c9),grass:pbr('grass',0xa7c68e),asphalt:pbr('asphalt',0xaeb1b0),bark:pbr('bark',0xc4bba5,2),
  ivory:new T.MeshStandardMaterial({color:0xe8e6dd,roughness:.55,side:T.DoubleSide}),silver:new T.MeshStandardMaterial({color:0xbac9cc,roughness:.33,metalness:.65}),
  glass:new T.MeshPhysicalMaterial({color:0x527c85,metalness:.38,roughness:.13,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:1.1}),
  dark:new T.MeshStandardMaterial({color:0x253538,metalness:.65,roughness:.4}),bronze:new T.MeshStandardMaterial({color:0x796c50,metalness:.7,roughness:.32}),
  wood:new T.MeshStandardMaterial({color:0x654a34,roughness:.64}),seat:new T.MeshStandardMaterial({color:0x3e6457,roughness:.85}),burgundy:new T.MeshStandardMaterial({color:0x673b36,roughness:.85}),
  white:new T.MeshStandardMaterial({color:0xf0eee2,roughness:.7}),paint:new T.MeshStandardMaterial({color:0xe6e1c8,roughness:.9}),
  lamp:new T.MeshStandardMaterial({color:0xf6ddab,emissive:0xf7c975,emissiveIntensity:1.5}),
  water:new T.MeshPhysicalMaterial({color:0x356366,metalness:.18,roughness:.13,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.4}),
 };
 const facade=document.createElement('canvas');facade.width=facade.height=512;const fc=facade.getContext('2d');
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){const x=col*128,y=row*128,k=(row*7+col*13)%11;const g=fc.createLinearGradient(x,y,x+128,y+128);g.addColorStop(0,k%3===0?'#bdc5c1':'#9cacae');g.addColorStop(1,k%3===0?'#929d99':'#6e868c');fc.fillStyle=g;fc.fillRect(x,y,128,128);fc.fillStyle='#35484b';fc.fillRect(x,y+104,128,24);fc.fillStyle='#ffffff12';fc.fillRect(x+7,y+8,114,3);if(k%3===0){fc.fillStyle='#c4b99d55';fc.fillRect(x+10,y+33,107,65);fc.fillStyle='#43515466';fc.fillRect(x+20,y+71,43,19);fc.fillRect(x+70,y+65,26,25);}if(k%4===0){fc.fillStyle='#b2b6ac66';for(let j=18;j<100;j+=6)fc.fillRect(x+6,y+j,116,2);}fc.strokeStyle='#263a3c';fc.lineWidth=2;fc.strokeRect(x,y,128,128);}
 const facadeMap=new T.CanvasTexture(facade);facadeMap.wrapS=facadeMap.wrapT=T.RepeatWrapping;facadeMap.colorSpace=T.SRGBColorSpace;facadeMap.anisotropy=max;m.glass.map=facadeMap;m.glass.color.set(0xb0c3c4);m.glass.metalness=.25;m.glass.envMapIntensity=.9;
 m.silver.color.set(0xdadfdc);m.silver.roughness=.43;m.silver.metalness=.38;
 // Broad limestone/concrete slabs on civic walks, rather than a stretched brown cobble image.
 m.stone.map=maps.concrete[0];m.stone.normalMap=maps.concrete[1];m.stone.color.set(0xe0e2dc);m.stone.roughness=.76;m.stone.normalScale.set(.12,.12);
 m.stone.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52),.38);\nvec2 slabP=vMapUv*vec2(5.,3.333);vec2 slabF=fract(slabP);float seam=max(smoothstep(.975,.995,slabF.x),smoothstep(.975,.995,slabF.y));float slabTone=fract(sin(dot(floor(slabP),vec2(12.9898,78.233)))*43758.5453);diffuseColor.rgb*=mix(.94+slabTone*.09,.48,seam);');};m.stone.customProgramCacheKey=()=> 'civic-stone-slabs-v3';
 m.leaf=new T.MeshStandardMaterial({map:await leafTask,color:0xdbe8db,alphaTest:.42,side:T.DoubleSide,roughness:.8});m.leaf.map.wrapS=m.leaf.map.wrapT=T.ClampToEdgeWrapping;
 m.water.userData.time={value:0};m.water.onBeforeCompile=shader=>{shader.uniforms.uWaterTime=m.water.userData.time;shader.vertexShader='varying vec3 vWaterWorld;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWaterWorld=(modelMatrix*vec4(transformed,1.)).xyz;');shader.fragmentShader='varying vec3 vWaterWorld;\nuniform float uWaterTime;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(normal+vec3(sin(vWaterWorld.x*1.8+uWaterTime)*.035,cos(vWaterWorld.z*2.1+uWaterTime*.7)*.035,0.));');};m.water.customProgramCacheKey=()=> 'amaravati-lake-ripples-v1';
 let env;if(mobile){const sky=document.createElement('canvas');sky.width=64;sky.height=32;const c=sky.getContext('2d'),g=c.createLinearGradient(0,0,0,32);g.addColorStop(0,'#66879d');g.addColorStop(.5,'#bfc6bf');g.addColorStop(1,'#77846a');c.fillStyle=g;c.fillRect(0,0,64,32);env=new T.CanvasTexture(sky);env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping;m.silver.metalness=.28;m.glass.metalness=.2;m.water.metalness=.08;const gen=new T.PMREMGenerator(renderer),reflection=gen.fromEquirectangular(env).texture;for(const material of[m.silver,m.glass,m.water]){material.envMap=reflection;material.envMapIntensity=.7;}gen.dispose();}else{env=await envTask;env.mapping=T.EquirectangularReflectionMapping;const gen=new T.PMREMGenerator(renderer);scene.environment=gen.fromEquirectangular(env).texture;gen.dispose();}scene.background=env;scene.backgroundBlurriness=.03;scene.environmentIntensity=.65;
 const [roadAtlas,regionalAtlas]=await roadTask,markingField=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);markingField.needsUpdate=true;roadAtlas.userData.vectorRoads=true;m.roadAtlas=roadAtlas;m.regionalRoadAtlas=regionalAtlas;markingField.colorSpace=T.NoColorSpace;markingField.generateMipmaps=false;markingField.minFilter=markingField.magFilter=T.LinearFilter;markingField.wrapS=markingField.wrapT=T.ClampToEdgeWrapping;m.roadPaint={texture:{value:markingField},bounds:{value:new T.Vector4(-24000,-9000,23000,22000)},night:{value:0}};m.roadAtlas.userData.regional=m.regionalRoadAtlas;m.roadAtlas.userData.paint=m.roadPaint;m.roadAtlas.userData.asphaltColor=m.asphalt.map;m.roadAtlas.userData.asphaltSurface=m.asphalt.normalMap;m.roadAtlas.wrapS=m.roadAtlas.wrapT=m.regionalRoadAtlas.wrapS=m.regionalRoadAtlas.wrapT=T.ClampToEdgeWrapping;m.roadAtlas.anisotropy=m.regionalRoadAtlas.anisotropy=max;
 m.grass.userData.landscape=true;m.grass.normalScale.set(.25,.25);
 return m;
}

// Terrain is shared survey geometry without UVs; project the photographic maps in metres.
export function terrainMaterial(source,metres=5){
 const m=source.clone();m.normalMap=null;
 m.onBeforeCompile=shader=>{
  shader.uniforms.uGroundNormal={value:source.normalMap};
  shader.vertexShader='varying vec3 vTerrainWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTerrainWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader='varying vec3 vTerrainWorld;\nuniform sampler2D uGroundNormal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP\nvec4 sampledDiffuseColor=texture2D(map,vTerrainWorld.xz/${metres.toFixed(2)}); diffuseColor*=sampledDiffuseColor;\n#endif`);
  if(source.normalMap)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\nvec3 groundN=texture2D(uGroundNormal,vTerrainWorld.xz/${metres.toFixed(2)}).xyz*2.-1.;normal=normalize(normal+mat3(viewMatrix)*vec3(groundN.x,0.,groundN.y)*.32);`);
 };
 if(source.userData.landscape){const prior=m.onBeforeCompile;m.onBeforeCompile=shader=>{prior(shader);shader.fragmentShader=`float landHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float landNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(landHash(i),landHash(i+vec2(1.,0.)),f.x),mix(landHash(i+vec2(0.,1.)),landHash(i+vec2(1.)),f.x),f.y);}
`+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 landP=vTerrainWorld.xz;
 float broad=landNoise(landP/240.)*.6+landNoise(landP/730.)*.4;
 float fine=landNoise(landP/22.);
 vec3 meadow=mix(vec3(.095,.16,.075),vec3(.19,.255,.13),smoothstep(.12,.86,broad));
 meadow*=.94+.12*fine;
 diffuseColor.rgb=mix(diffuseColor.rgb,meadow,.38);
 `);};}
 m.customProgramCacheKey=()=>`world-pbr-v2-${metres}-land-${!!source.userData.landscape}`;return m;
}

// Material.clone does not copy shader callbacks. Retain the surface shader when composing masks.
export function withLakeMask(source,x,z){
 const material=source.clone(),prior=source.onBeforeCompile,key=source.customProgramCacheKey();
 material.onBeforeCompile=shader=>{prior.call(material,shader);shader.vertexShader='varying vec3 vLakeWorld;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLakeWorld=(modelMatrix*vec4(transformed,1.)).xyz;');shader.fragmentShader='varying vec3 vLakeWorld;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif(distance(vLakeWorld.xz,vec2(${x.toFixed(3)},${z.toFixed(3)}))<181.) discard;`);};
 material.customProgramCacheKey=()=>key+'-geographic-lake-v3';return material;
}

// Roads are a terrain material layer. They cannot compete with the terrain in the depth buffer.
export function withRoadAtlas(source,atlas,legacyOverlay=false){
 const material=source.clone(),prior=source.onBeforeCompile,key=source.customProgramCacheKey();
 material.onBeforeCompile=shader=>{
  prior.call(material,shader);
  Object.assign(shader.uniforms,{uRoadAtlas:{value:atlas},uRegionalRoadAtlas:{value:atlas.userData.regional||atlas},uAsphaltColor:{value:atlas.userData.asphaltColor},uAsphaltSurface:{value:atlas.userData.asphaltSurface},uRoadPaint:atlas.userData.paint.texture,uRoadPaintBounds:atlas.userData.paint.bounds,uRoadNight:atlas.userData.paint.night});
  shader.vertexShader='varying vec2 vRoadWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoadWorld=(modelMatrix*vec4(transformed,1.)).xz;');
  shader.fragmentShader=`uniform sampler2D uRoadAtlas;uniform sampler2D uRegionalRoadAtlas;uniform sampler2D uAsphaltColor;uniform sampler2D uAsphaltSurface;uniform sampler2D uRoadPaint;uniform vec4 uRoadPaintBounds;uniform float uRoadNight;varying vec2 vRoadWorld;
float roadStripe(float d,float width){float aa=max(fwidth(d),.015);return (1.-smoothstep(width*.5-aa*.5,width*.5+aa*.5,abs(d)))*min(1.,width/aa);}
float roadWindow(float s,float low,float high){float aa=max(fwidth(s),.025);return smoothstep(low-aa,low+aa,s)*(1.-smoothstep(high-aa,high+aa,s));}
float roadArrow(float lateral,float along){float shaft=roadStripe(lateral,.26)*roadWindow(along,-1.4,.3);float head=roadStripe(lateral,max(0.,1.6-along))*roadWindow(along,.3,1.6);return max(shaft,head);}
`+shader.fragmentShader;
  if(legacyOverlay)shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nvec2 legacyUV=(vRoadWorld-vec2(-24000.,-9000.))/vec2(23000.,22000.);if(all(greaterThanEqual(legacyUV,vec2(0.)))&&all(lessThanEqual(legacyUV,vec2(1.)))){vec3 legacyRoad=texture2D(uRegionalRoadAtlas,legacyUV).rgb;if(max(legacyRoad.r,legacyRoad.g)>.1)discard;}');
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 vec3 roadClass=vec3(0.);
 vec2 regionalUV=(vRoadWorld-vec2(-24000.,-9000.))/vec2(23000.,22000.);
 if(all(greaterThanEqual(regionalUV,vec2(0.)))&&all(lessThanEqual(regionalUV,vec2(1.))))roadClass=texture2D(uRegionalRoadAtlas,regionalUV).rgb;
 vec2 roadUV=(vRoadWorld-vec2(-15500.,-6000.))/vec2(5500.,8200.);
 if(all(greaterThanEqual(roadUV,vec2(0.)))&&all(lessThanEqual(roadUV,vec2(1.))))roadClass=texture2D(uRoadAtlas,roadUV).rgb;
 float roadAmount=${atlas.userData.vectorRoads?'0.':'smoothstep(.35,.65,roadClass.r)'};
 vec2 paintUV=(vRoadWorld-uRoadPaintBounds.xy)/uRoadPaintBounds.zw;
 vec3 paintSample=vec3(0.);
 if(all(greaterThanEqual(paintUV,vec2(0.)))&&all(lessThanEqual(paintUV,vec2(1.)))){
  vec4 roadField=texture2D(uRoadPaint,vec2(paintUV.x,1.-paintUV.y));
  if(roadField.a>.2){float lateral=(roadField.r*255.-128.)/8.;vec2 phaseVector=roadField.gb*2.-1.;float confidence=smoothstep(.4,.9,length(phaseVector));float station=mod(atan(phaseVector.y,phaseVector.x+1e-7)/6.28318530718*96.+96.,96.);float four=step(.75,roadField.a);float halfWidth=mix(3.5,6.8,four);float phaseAA=clamp(fwidth(station),.03,3.);float dash=1.-smoothstep(3.-phaseAA,3.+phaseAA,mod(station,12.));
   paintSample.r=max(roadStripe(abs(lateral)-halfWidth,.15),mix(roadStripe(lateral,.13),roadStripe(abs(lateral)-3.4,.13),four)*dash);
   paintSample.g=roadStripe(abs(lateral)-.13,.10)*four;
   float arrowS=(mod(station-35.+48.,96.)-48.)*(lateral<0.?1.:-1.);float arrows=roadArrow(abs(lateral)-1.7,arrowS);if(four>.5)arrows=max(arrows,roadArrow(abs(lateral)-5.05,arrowS));paintSample.r=max(paintSample.r,arrows);paintSample*=confidence;
  }
 }
 vec2 asphaltUV=vRoadWorld/3.;
 ${atlas.userData.vectorRoads?'diffuseColor.rgb*=1.-roadClass.g*.04;':'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.22,.15),roadClass.g);'}
 if(roadAmount>.005){
  vec3 aggregate=texture2D(uAsphaltColor,asphaltUV).rgb;
  vec3 broadAggregate=texture2D(uAsphaltColor,vRoadWorld/17.+vec2(.37,.19)).rgb;
  vec3 asphaltPhoto=mix(aggregate,broadAggregate,.16);float asphaltTone=dot(asphaltPhoto,vec3(.2126,.7152,.0722));vec3 roadAlbedo=mix(asphaltPhoto,vec3(asphaltTone),.94)*vec3(.62,.67,.72);
  diffuseColor.rgb=mix(diffuseColor.rgb,roadAlbedo,roadAmount);
  roughnessFactor=mix(roughnessFactor,clamp(texture2D(uAsphaltSurface,asphaltUV).a,.72,.98),roadAmount);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.77,.69),paintSample.r*roadAmount);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.59,.13),paintSample.g*roadAmount);
 }
 `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 if(roadAmount>.005){vec3 roadBump=texture2D(uAsphaltSurface,asphaltUV).rgb*2.-1.;vec3 roadN=normalize(mat3(viewMatrix)*vec3(roadBump.x*.18,1.,-roadBump.y*.18));normal=normalize(mix(normal,roadN,roadAmount*.7));}
 `);
 };
 material.customProgramCacheKey=()=>key+'-vector-road-surfaces-v6-'+legacyOverlay;return material;
}
