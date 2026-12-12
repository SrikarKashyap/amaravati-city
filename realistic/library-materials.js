import * as T from 'three';
export function libraryMaterials(){
 const colors={concrete:0xeeeae0,stone:0xd6d9d3,grass:0x74845e,asphalt:0x454b4d,bark:0x695143,ivory:0xe8e6dd,silver:0xdadfdc,glass:0x78949a,dark:0x253538,bronze:0x796c50,wood:0x654a34,seat:0x3e6457,burgundy:0x673b36,white:0xf0eee2,paint:0xe6e1c8,lamp:0xf6ddab,water:0x426c72,leaf:0x416048};
 return Object.fromEntries(Object.entries(colors).map(([key,color])=>[key,new T.MeshStandardMaterial({color,roughness:key==='glass'?.28:.72,metalness:['silver','bronze'].includes(key)?.35:key==='glass'?.18:0,side:T.DoubleSide})]));
}
