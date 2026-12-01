import * as T from 'three';
export function createRoadMaterials(){
 return ['#484e51','#b9b7ac','#d1cec3','#a69a80','#aaa99d','#d7d2ba'].map((color,i)=>{
  const material=new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 roadPosition;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroadPosition=(modelMatrix*vec4(position,1.0)).xyz;');
   shader.fragmentShader='varying vec3 roadPosition;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float grain=fract(sin(dot(floor(roadPosition.xz*24.0),vec2(12.9898,78.233)))*43758.5453);
    diffuseColor.rgb*=0.94+0.12*grain;
    ${i===1||i===4?'vec2 slab=abs(fract(roadPosition.xz/'+(i===1?'0.65':'2.0')+')-0.5);float seam=step(0.475,max(slab.x,slab.y));diffuseColor.rgb*=1.0-0.13*seam;':''}
   `);
  };
  material.customProgramCacheKey=()=>`city-road-v1-${i}`;
  return material;
 });
}
