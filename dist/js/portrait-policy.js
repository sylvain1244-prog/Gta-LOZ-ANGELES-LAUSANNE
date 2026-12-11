// Keep the playable hero and nearby authored faces in the detailed tier.
// Only visual culling happens beyond the budget; the actors themselves keep ticking.
export function portraitMode(state){
 if(!state)return 'detail';
 if(state==='simple-v2')return 'simple';
 // Migrate the old toggle so a saved low-detail session can recover the original portraits.
 return 'detail';
}
export function portraitCandidates(list,max,dist){
 return list
   .filter(x=>x.distance<=dist||x.hero)
   .sort((a,b)=>Number(b.hero)-Number(a.hero)||((b.distance<18?Number(b.named)||0:0)-(a.distance<18?Number(a.named)||0:0))||a.distance-b.distance)
   .slice(0,max);
}
export function nextPortraitScale({scale=1,bad=0,good=0},fps,mobile,ceiling){
 const target=mobile?30:55, floor=Math.min(ceiling,mobile?.78:.75);
 const min=floor/Math.max(ceiling,.01);
 if(!Number.isFinite(fps)||fps<3)return {scale,bad:0,good:0};
 if(fps<target-3){
   bad++;good=0;
   if(bad>=2){scale=Math.max(min,scale-.065);bad=0;}
 }else if(fps>target+6){
   good++;bad=0;
   if(good>=2){scale=Math.min(1,scale+.07);good=0;}
 }else{bad=0;good=0;}
 return {scale:Math.min(1,Math.max(min,scale)),bad,good};
}
