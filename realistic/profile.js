export function getRenderProfile({userAgent='',touchPoints=0,coarsePointer=false,deviceMemory=8,forceMobile=false,mobileHint=false,viewportWidth=Infinity,viewportHeight=Infinity}={}){
 const mobile=forceMobile||mobileHint||/Mobi|Android|iPhone|iPad|iPod|IEMobile|Windows Phone|Silk|Kindle|Opera Mini/i.test(userAgent)||(touchPoints>0&&(coarsePointer||Math.min(viewportWidth,viewportHeight)<=1024))||(deviceMemory>0&&deviceMemory<=4);
 const constrained=mobile&&deviceMemory>0&&deviceMemory<=2;
 return {mobile,constrained,maxRenderPixels:mobile?900000:Infinity,pixelRatio:constrained?1:1.5,antialias:!constrained,shadows:!mobile,frameInterval:mobile?1000/30:0,terrain:mobile?'./data/overview-mobile-fast.bin.gz':'./data/overview-fast.bin.gz',textureRoot:mobile?'./realistic-assets/mobile/':'./realistic-assets/',maxTextureSize:mobile?2048:8192};
}

export function renderPixelRatio(profile,width,height,dpr=1,quality='balanced'){
 const cap=profile.mobile?(profile.constrained||quality==='low'?1:quality==='high'?1.75:profile.pixelRatio):quality==='high'?2:quality==='low'?1:profile.pixelRatio;
 const budget=profile.mobile&&quality==='high'&&!profile.constrained?1400000:profile.maxRenderPixels;
 return Math.min(dpr,cap,Math.sqrt(budget/Math.max(1,width*height)));
}
