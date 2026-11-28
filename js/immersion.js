// Progression d'exploration et résidences abstraites (sans intérieur 3D).
export const SITES = {flon:{price:1800,reward:100},riponne:{price:2400,reward:100},stf:{price:3200,reward:100},cath:{price:0,reward:150}};
export function freshImmersion(){return {visited:[],owned:[]};}
export function discover(state,places,x,z){const found=[];for(const [id,site] of Object.entries(SITES)){const p=places[id];if(p&&Math.hypot(x-p.x,z-p.z)<22&&!state.visited.includes(id)){state.visited.push(id);found.push({id,reward:site.reward});}}return found;}
export function purchase(state,id,money){const p=SITES[id]?.price;if(!p||!state.visited.includes(id)||state.owned.includes(id)||money<p)return 0;state.owned.push(id);return p;}
