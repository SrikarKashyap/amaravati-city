export function getRenderProfile({userAgent='',touchPoints=0,coarsePointer=false,deviceMemory=8,forceMobile=false,mobileHint=false,viewportWidth=Infinity,viewportHeight=Infinity}={}){
 const mobile=forceMobile||mobileHint||/Mobi|Android|iPhone|iPad|iPod|IEMobile|Windows Phone|Silk|Kindle|Opera Mini/i.test(userAgent)||(touchPoints>0&&(coarsePointer||Math.min(viewportWidth,viewportHeight)<=1024))||(deviceMemory>0&&deviceMemory<=4);
 return {mobile,pixelRatio:mobile?1:1.5,antialias:!mobile,shadows:!mobile,frameInterval:mobile?1000/30:0,terrain:mobile?'./data/overview-mobile.bin.gz':'./data/overview-fast.bin.gz',textureRoot:mobile?'./realistic-assets/mobile/':'./realistic-assets/',maxTextureSize:mobile?2048:8192};
}
