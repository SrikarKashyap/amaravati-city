export function buildParkAmenities(city,architecture,m,planning,definitions){
 const courts=[];
 for(const park of definitions.parks){const{x,z,name}=park,b=architecture.batch(name,{id:'park-'+park.district},x,z);
  b.box(0,.16,0,3.2,.14,44,m.stone);b.box(0,.16,0,44,.14,3.2,m.stone);b.box(0,.16,0,9,.14,9,m.stone);b.floor(0,0,3.2,44,.3);b.floor(0,0,44,3.2,.3);
  for(const side of[-1,1])for(const axis of[0,1]){const px=axis?side*15:5,pz=axis?5:side*15;
   for(let slat=0;slat<5;slat++)b.box(px,.48,pz+(slat-2)*.1,2.1,.08,.08,m.wood);
   for(let slat=0;slat<4;slat++)b.box(px,.8+slat*.12,pz-.3,2.1,.075,.065,m.wood);
   for(const leg of[-.8,.8]){b.box(px+leg,.15,pz,.07,.34,.55,m.dark);b.box(px+leg,.5,pz-.3,.07,.75,.07,m.dark);}
   b.cylinder(axis?side*18:3,.2,axis?3:side*18,.07,4.2,m.dark,.07,6);b.box(axis?side*18:3,4.4,axis?3:side*18,.65,.12,.65,m.lamp);
  }
  b.finish();courts.push({x,z});
 }
 if(planning.layout)planning.layout.trees=planning.layout.trees.filter(p=>!courts.some(c=>Math.abs(p.x-c.x)<4&&Math.abs(p.z-c.z)<23||Math.abs(p.z-c.z)<4&&Math.abs(p.x-c.x)<23));
 return{courts};
}
