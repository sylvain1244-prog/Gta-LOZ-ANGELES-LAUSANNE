// Manette (API Gamepad standard : Xbox, PlayStation, manettes Bluetooth Android).
// Lecture à chaque image, zone morte, fronts montants des boutons.
export const PAD = { on: false, id: '', lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, held: {}, down: {} };
// noms des boutons du mappage « standard »
const B = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
const dz = v => Math.abs(v) < .18 ? 0 : (v - Math.sign(v) * .18) / .82;
let prev = {};
addEventListener('gamepadconnected', e => { PAD.id = e.gamepad.id; });
addEventListener('gamepaddisconnected', () => { PAD.on = false; });
export function pollPad() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  const g = [...list].find(p => p && p.connected);
  PAD.down = {};
  if (!g) { PAD.on = false; PAD.lx = PAD.ly = PAD.rx = PAD.ry = PAD.lt = PAD.rt = 0; PAD.held = {}; prev = {}; return PAD; }
  PAD.on = true; PAD.id = g.id;
  const ax = g.axes || [];
  PAD.lx = dz(ax[0] || 0); PAD.ly = dz(ax[1] || 0); PAD.rx = dz(ax[2] || 0); PAD.ry = dz(ax[3] || 0);
  const bv = i => { const b = g.buttons[i]; return b ? (typeof b === 'object' ? b.value || (b.pressed ? 1 : 0) : b) : 0; };
  PAD.lt = bv(B.lt); PAD.rt = bv(B.rt);
  for (const k in B) { const h = bv(B[k]) > .5; PAD.held[k] = h; if (h && !prev[k]) PAD.down[k] = true; prev[k] = h; }
  return PAD;
}
