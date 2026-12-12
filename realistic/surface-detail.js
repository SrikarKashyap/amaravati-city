import * as T from 'three';
// Requested only after entering Walk. First visibility keeps the original texture set.
export async function upgradeNearbySurfaces(scene,m,{mobile=false,constrained=false,saveData=false}={}){
 if(constrained||saveData)return {upgraded:0};
 const list=mobile?[['grass','map','grass_ground-color-mobile'],['concrete','map','concrete_floor_02-color-mobile']]:[['grass','map','grass_ground-color'],['asphalt','map','asphalt_02-color'],['asphalt','normalMap','asphalt_02-normal'],['concrete','map','concrete_floor_02-color'],['concrete','normalMap','concrete_floor_02-normal']];
 const loader=new T.TextureLoader();let upgraded=0;
 for(const[key,slot,name]of list){const base=m[key]?.[slot];if(!base)continue;let image;
  try{image=await loader.loadAsync('./realistic-assets/detail/'+name+'.webp?v=1');}catch{continue;}
  const source=base.source;base.image=image.image;const textures=new Set([base]);
  const collect=material=>{for(const field of['map','normalMap'])if(material?.[field]?.source===source)textures.add(material[field]);};
  for(const material of Object.values(m))collect(material);
  scene.traverse(o=>{if(o.isMesh)for(const material of Array.isArray(o.material)?o.material:[o.material])collect(material)});
  for(const texture of textures)texture.needsUpdate=true;
  image.dispose();upgraded++;
 }
 return {upgraded};
}
