export function getRenderProfile({userAgent='',touchPoints=0,coarsePointer=false,deviceMemory=8,forceMobile=false}={}){
 const mobile=forceMobile||/Android|iPhone|iPad|iPod/i.test(userAgent)||(coarsePointer&&touchPoints>0)||(deviceMemory>0&&deviceMemory<=4);
 return {mobile,pixelRatio:mobile?1:1.5,antialias:!mobile,shadows:!mobile,frameInterval:mobile?1000/30:0,terrain:mobile?'./data/overview-mobile.bin.gz':'./data/overview.bin.gz',textureRoot:mobile?'./realistic-assets/mobile/':'./realistic-assets/',maxTextureSize:mobile?2048:8192};
}
