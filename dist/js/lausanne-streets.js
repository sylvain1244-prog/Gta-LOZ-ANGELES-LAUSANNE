// Appearance classes for the existing Lausanne ribbon geometry (not navmesh).
export const CITY_STREET={plain:0,cite:1,flon:2,avenue:3,oldTown:4,residential:5};
const cite=/Cathédrale|\bCité(?:-|\b)|de l.Ac(ad|àd)émie|Pierre-Viret|Escaliers du Marché/i;
const flon=/\bFlon\b|Place de l.Europe|Jean-Jacques-Mercier-Marcel|Rue de Genève|Grand-Pont|Place Bel-Air|Rue des Côtes-de-Montbenon/i;
const centre=/\bBourg\b|Mercerie|Palud|Riponne|Saint-François|Saint-Laurent|Marterey|Ruelle|Cheneau|Rue Centrale|Rue de la Louve/i;
export function lausanneStreetProfile(r){
 const name=r.n||'';
 if(r.bridge) return CITY_STREET.plain;
 if(cite.test(name))return CITY_STREET.cite;
 if(flon.test(name))return CITY_STREET.flon;
 if(centre.test(name))return CITY_STREET.oldTown;
 if(/^(?:Avenue|Route|Boulevard) /i.test(name)||(r.car&&r.w>=8))return CITY_STREET.avenue;
 return CITY_STREET.residential;
}
