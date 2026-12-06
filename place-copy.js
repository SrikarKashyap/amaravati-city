export function placeType(site){
 if(site.kind==='district-amenity')return site.category;

 const n=(site.id+' '+site.name).toLowerCase();

 if(/assembly|legislat/.test(n))return 'Legislature';

 if(/court|judic/.test(n))return 'Justice';

 if(/housing|residen|bungalow|happynest|\bquarters\b|apartments/.test(n))return 'Homes';

 if(/quantum/.test(n))return 'Technology';

 if(/university|institute|bits|vit|srm|amrita|nid|college/.test(n))return 'Education';

 if(/bank|financial|rbi|insurance/.test(n))return 'Finance';

 if(site.kind==='planned-theme-city')return 'City district';

 return 'Government & civic';

}

export function placeDescription(site){
 if(site.kind==='district-amenity')return site.description;

 const n=(site.id+' '+site.name).toLowerCase();

 if(/assembly|legislat/.test(n))return 'Amaravati’s central landmark rises from a lakeside setting, crowned by a sweeping roof and slender spire. Explore the promenade or step inside the chambers.';

 if(/high.court|agc-f-01/.test(n))return 'Terraced rooflines frame the High Court, with a broad entrance, reflecting water and landscaped public spaces.';

 if(/secretariat|agc-e-11|agc-e-12/.test(n))return 'The Secretariat towers bring government offices together around gardens, shaded walks and public approaches.';

 if(/quantum/.test(n))return 'A centre for quantum research and technology, surrounded by offices and landscaped campus spaces.';

 if(/happynest/.test(n))return 'A residential community of apartment towers, gardens and shared outdoor spaces.';

 const type=placeType(site);

 if(type==='Homes')return 'A residential neighbourhood with homes, gardens and tree-lined streets.';

 if(type==='Education')return 'An education campus with academic buildings, shared spaces and landscaped grounds.';

 if(type==='Finance')return 'Part of Amaravati’s growing network of banking, financial services and business destinations.';

 if(type==='City district')return site.description||'Explore this district of Amaravati.';

 return 'Explore this destination in Amaravati’s government and civic district.';

}

export function statusLabel(site){return site.status==='operational'?'Open':site.status==='construction'||site.status==='mapped-construction'?'Under construction':'Planned';}

export const placeName=site=>site.name.replace(/^Mapped construction site$/i,"Construction site");
export const imageCredit=value=>(value||" ").replace(/;?\s*published by\s*/gi," · ").replace(/^Courtesy\s+/i,"").trim();
