// Browser racing controls, independent of the scene, browser input and UI.
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
export const DRIVE_STEP=1/60;
export function driveControls(r,raw,state,assisted,dt){
 const p=r.cars[0], sample=r.track.sample, setup=r.setup;
 const b=sample(p.s,0).bend||0;
 const a=Math.max(Math.abs(b),Math.abs(sample(p.s+16,0).bend)*.9,Math.abs(sample(p.s+28,0).bend)*.76);
 const hint=Math.max(19,Math.min(setup.speed,Math.sqrt(20*setup.grip/Math.max(.0048,a))*1.16));
 const rawSteer=clamp(raw.steer||0,-1,1);
 let wanted=rawSteer;
 if(assisted){
   // Driver selects the line; assist counters understeer and settles back towards the centre.
   const target=Math.abs(b)>.024?-Math.sign(b)*1.9:0;
   const correction=clamp((target-p.lane)*.26+Math.sign(b)*Math.max(0,p.speed-Math.sqrt(20*setup.grip/Math.max(.005,Math.abs(b)))-1)*.044,-.38,.38);
   wanted=clamp(rawSteer+correction*(1-Math.abs(rawSteer)*.75),-1,1);
 }
 const factor=1-Math.exp(-dt*(Math.abs(wanted)>Math.abs(state.steer||0)?14:19));
 state.steer=(state.steer||0)+(wanted-(state.steer||0))*factor;
 const tooFast=p.speed>hint+2.6&&a>.015;
 return {steer:state.steer,boost:!!raw.boost,gas:assisted?!raw.brake&&p.speed<hint+.42:!!raw.gas,brake:!!raw.brake||(assisted&&tooFast),hint,corner:a>.022,turn:b};
}
export function advanceDrive(r,raw,state,assisted,dt,step){
 state.bank=Math.min(.1,(state.bank||0)+Math.max(0,Math.min(.1,dt)));let command;
 while(state.bank>=DRIVE_STEP&&r.phase!=='done'){
   command=driveControls(r,raw,state,assisted,DRIVE_STEP);
   step(r,command,DRIVE_STEP);state.bank-=DRIVE_STEP;
 }
 return command||driveControls(r,raw,state,assisted,0);
}
