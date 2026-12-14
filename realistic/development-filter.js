export function initialConfirmedBuildings(params,saved=false){
 const sharedPlots=(params.get('plots')||'').split(',').some(code=>/^[A-Z0-9-]{3,80}$/.test(code));
 if(sharedPlots)return true;
 const setting=params.get('development');return setting?setting==='confirmed':saved;
}

export function isLocatedConfirmedBuilding(record){
 return !record.unlocated&&record.site.kind!=='district-amenity'&&Array.isArray(record.site.world)&&record.site.world.length===2&&record.site.world.every(Number.isFinite);
}

export function createDevelopmentFilter({architecture,urban,city,existing}){
 let confirmedOnly=false;
 const allows=record=>!confirmedOnly||isLocatedConfirmedBuilding(record);
 return {allows,get confirmedOnly(){return confirmedOnly;},set(value){
  confirmedOnly=Boolean(value);city.confirmedBuildingsOnly=confirmedOnly;
  urban.setInfillVisible(!confirmedOnly);
  architecture.setSiteFilter(confirmedOnly?isLocatedConfirmedBuilding:null);
  existing.invalidate();
 }};
}
