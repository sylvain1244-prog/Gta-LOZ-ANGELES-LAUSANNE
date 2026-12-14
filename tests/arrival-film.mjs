import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const filmSource = await readFile(new URL('../dist/js/arrival-film.js', import.meta.url), 'utf8');
const {shouldPlayArrivalFilm, playArrivalFilm} = await import('data:text/javascript;base64,' + Buffer.from(filmSource.replace('import.meta.url', JSON.stringify('https://example.invalid/game/js/arrival-film.js'))).toString('base64'));
for (let mask = 0; mask < 16; mask++) {
  const flags = [1,2,4,8].map(bit => Boolean(mask & bit));
  assert.equal(shouldPlayArrivalFilm(...flags), mask === 0);
}

let mediaPolicy = 'ok';
class Element extends EventTarget {
  constructor(tag) { super(); this.tag = tag; this.style = {}; this.children = []; this.attrs = {}; }
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this[k]; }
  append(...children) { this.children.push(...children); }
  remove() { this.removed = true; }
  pause() { this.paused = true; }
  load() {}
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatchEvent(new Event('close')); }
  play() { return mediaPolicy === 'reject' ? Promise.reject(Error('autoplay')) : Promise.resolve(); }
}
globalThis.document = Object.assign(new EventTarget(), {hidden:false, body:new Element('body'), createElement: tag => new Element(tag)});
const fakeWindow = new EventTarget();
let reducedMotion = false;
fakeWindow.matchMedia = () => ({matches:reducedMotion});
globalThis.window = fakeWindow;
const modal = () => document.body.children.at(-1);
const event = name => new Event(name, {cancelable:true});

let p = playArrivalFilm();
assert.equal(modal().open,true);
const video = modal().children[0], [sound, skip] = modal().children[1].children;
assert.equal(video.src,'https://example.invalid/game/assets/ouchy/kaito-chute-v4.mp4');
assert.equal(video.muted,true);
sound.dispatchEvent(event('click')); assert.equal(video.muted,false);
video.dispatchEvent(event('playing'));
video.dispatchEvent(event('ended'));
assert.equal(await p,'ended');
assert.equal(modal().removed,true);
assert.equal(video.src,undefined);
assert.equal(video.paused,true);

p = playArrivalFilm(); modal().children[1].children[1].dispatchEvent(event('click')); assert.equal(await p,'skipped');
p = playArrivalFilm(); modal().dispatchEvent(event('cancel')); assert.equal(await p,'skipped');
p = playArrivalFilm(); modal().children[0].dispatchEvent(event('error')); assert.equal(await p,'unavailable');
mediaPolicy='reject'; assert.equal(await playArrivalFilm(),'unavailable'); mediaPolicy='ok';
p = playArrivalFilm(); document.hidden = true; document.dispatchEvent(event('visibilitychange')); assert.equal(await p,'background'); document.hidden = false;
reducedMotion=true; assert.equal(await playArrivalFilm(),'disabled'); reducedMotion=false;

const timers = new Map();
const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;
globalThis.setTimeout = (fn, ms) => { timers.set(ms,fn); return ms; };
globalThis.clearTimeout = id => timers.delete(id);
try {
  p = playArrivalFilm(); timers.get(4500)(); assert.equal(await p,'unavailable');
  p = playArrivalFilm(); modal().children[0].dispatchEvent(event('playing')); assert.equal(timers.has(4500),false);
  timers.get(13500)(); assert.equal(await p,'timeout');
  assert.equal(timers.size,0);
} finally {
  globalThis.setTimeout=realSetTimeout;
  globalThis.clearTimeout=realClearTimeout;
}

const arrival = await readFile(new URL('../dist/js/arrivee.js', import.meta.url), 'utf8');
const fn = arrival.slice(arrival.indexOf('export async function startArrival'), arrival.indexOf('\nfunction spawnInes')).replace('export ', '');
for (const scenario of [
  { label:'nouvelle partie', film:true },
  { label:'passer', film:true, mediaResult:'skipped' },
  { label:'vidéo bloquée', film:true, mediaResult:'unavailable' },
  { label:'exception vidéo', film:true, mediaResult:'throw' },
  { label:'continuer', continuing:true },
  { label:'souvenir', memory:true },
  { label:'déjà vu', seen:true },
  { label:'carte indisponible', mapMissing:true },
]) {
  const trace = [], s = {seen:Boolean(scenario.seen)}, S={state:'play'};
  const sandbox = {
    S, run:null, resumedGame:Boolean(scenario.continuing), st:()=>s, hold:v=>trace.push('hold:'+v),
    met:()=>false, ENV:{hour:18}, fade:v=>trace.push('fade:'+v), wait:async()=>{},
    card:()=>trace.push('card'), goTo:async()=>scenario.mapMissing?null:{id:'ouchy'},
    keep:()=>{ assert.equal(s.checkpoint,'meet'); assert.equal(s.seen,true); trace.push('save'); },
    OY:()=>2800, strike:()=>trace.push('strike'), K:v=>v, inesArrives:()=>trace.push('next'),
    A:{pl:{x:-6,z:-5},say:(_,next)=>{trace.push('say');next();},toast:()=>{},releaseRoomInput:()=>trace.push('release')},
    shouldPlayArrivalFilm,
    playArrivalFilm:async()=>{ assert.equal(S.state,'arrival-film'); trace.push('film');if(scenario.mediaResult==='throw')throw Error('video');return scenario.mediaResult??'ended'; },
    console:{warn:()=>{}},
  };
  const result = await runInNewContext(fn + '\nstartArrival(' + Boolean(scenario.memory) + ')',sandbox);
  assert.equal(result,!scenario.mapMissing,scenario.label);
  assert.equal(trace.includes('film'),Boolean(scenario.film),scenario.label);
  assert.equal(S.state,'play',scenario.label);
  assert.equal(s.seen, !scenario.mapMissing,scenario.label);
  if (scenario.film) {
    assert.ok(trace.indexOf('save')<trace.indexOf('film')&&trace.indexOf('film')<trace.indexOf('strike'),scenario.label);
    assert.equal(trace.filter(x=>x==='release').length,2);
  }
  assert.equal(trace.filter(x=>x==='next').length,scenario.mapMissing?0:1,scenario.label);
}
console.log('16 garde-fous, 8 scénarios de raccord, lecture et récupération simulées : OK');
