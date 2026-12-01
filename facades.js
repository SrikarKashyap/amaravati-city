import * as T from 'three';
export async function applyVijayawadaFacades(facades,city){
 const loader=new T.TextureLoader();
 const maps=await Promise.all(facades.map((_,i)=>loader.loadAsync(`./textures-trial/facade-${i}.webp`)));
 maps.forEach((map,i)=>{map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(.5,.5);map.anisotropy=8;const old=facades[i].map;facades[i].map=map;facades[i].needsUpdate=true;old?.dispose()});
 city.generation++;
}
