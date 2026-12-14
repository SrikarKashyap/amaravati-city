export const ZONE_COLOURS={housing:['Residential','#edbf68'],villas:['Low-density housing','#d9d18c'],commercial:['Commercial','#e28b98'],'mixed-use':['Mixed use','#bb96df'],offices:['Business parks','#8aa9dc'],government:['Government','#78c6d4'],institutional:['Education, health & culture','#d1a080'],special:['Special zone','#c7a6bb'],park:['Parks & open space','#77b891']};
export const zoneKey=p=>String(p.zone||'').replace(/\s+/g,' ').replace(/\s*-\s*/g,'-').trim();
export function zoneMatches(p,filter=''){return Boolean(p.zone)&&(!filter||zoneKey(p)===filter);}
export function zoneColour(p){return ZONE_COLOURS[p.kind]?.[1]||'#bac4ca';}

