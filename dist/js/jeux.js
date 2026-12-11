// v52 : « Mes jeux » · les jeux de Toledo (Foudre FC, Profesia…) jouables sur la télé et la console de l'appartement.
// Les jeux sont des fichiers de l'artefact (games/pro/…), ouverts dans un cadre plein écran avec un bouton de retour.
const GAMES = [
  { id: 'match', ico: '⚽', name: 'Foudre FC · Match 3D', d: 'Le match en 3D : Kaito ange et démon, frappes chargées, Éclair et Orage ultime.', src: 'games/pro/match/index.html', c1: '#3a2a08', c2: '#120c02', big: true },
  { id: 'profesia', ico: '⚡', name: 'Profesia · Cité de la Foudre', d: 'La ville de Profesia, ses quartiers, son académie et ses matchs.', src: 'games/pro/profesia/index.html', c1: '#2a1a48', c2: '#0c0818', big: true },
  { id: 'parallele', ico: '🌀', name: 'Le Monde parallèle', d: 'Foudre FC de l’autre côté du miroir.', src: 'games/pro/parallele/index.html', c1: '#123040', c2: '#061018' },
  { id: 'legendes', ico: '🏆', name: 'Les Légendes du Terrain', d: 'Affronte les légendes de Foudre FC.', src: 'games/pro/arcade/legendes.html', c1: '#3a1a12', c2: '#140806' },
  { id: 'ordres', ico: '📋', name: 'Ordres d’attaque', d: 'Donne les bons ordres au bon moment.', src: 'games/pro/arcade/ordres.html', c1: '#1d3a2e', c2: '#0b1712' },
];
// trop gros pour être copiés dans le jeu : ils s'ouvrent à part (lien claude.ai)
const LINKS = [
  { ico: '🎬', name: 'Foudre FC · Accueil Studio', d: 'La version la plus complète, avec les vidéos de Kaito.', href: 'https://claude.ai/artifact/VS2PunJjiBR9MjgJDxwejn' },
  { ico: '🏟️', name: 'Foudre FC · Édition intégrale 3D', d: '5v5 et 11v11, circuit astral et académie.', href: 'https://claude.ai/artifact/GnP5pduJurkWMZ2w2NLo4v' },
];
const CSS = `
#jeux{position:fixed;inset:0;z-index:75;background:radial-gradient(120% 80% at 50% 0%,#1a1f2e,#06080d 70%);color:#f4f1ea;font-family:var(--body,'Barlow Condensed'),system-ui,sans-serif;display:flex;flex-direction:column}
#jeux.hidden{display:none}
#jeux .jx-top{display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top)) 14px 8px;border-bottom:1px solid #ffffff14;background:#06080dcc}
#jeux .jx-top b{flex:1;font-family:var(--serif,serif);letter-spacing:.14em;color:var(--gold,#d9b46a);font-size:clamp(14px,2.4vw,19px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#jeux .jx-top button{font:inherit;font-weight:700;font-size:14px;color:#fff;background:#ffffff14;border:1px solid #ffffff2a;border-radius:10px;padding:8px 12px;min-height:40px;cursor:pointer;white-space:nowrap}
#jeux .jx-top button.back{background:linear-gradient(180deg,#f1d08a,#c59a46);color:#1a1206;border-color:#f6e2b0}
#jeux .jx-scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 14px calc(18px + env(safe-area-inset-bottom))}
#jeux .jx-p{margin:0 2px 12px;font-size:14px;color:#f4f1eabb;max-width:760px}
#jeux .jx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
#jeux .jx-card{text-align:left;font:inherit;color:inherit;cursor:pointer;border-radius:14px;padding:12px;min-height:118px;display:flex;flex-direction:column;gap:4px;border:1px solid #ffffff1c;background:linear-gradient(160deg,var(--c1),var(--c2));text-decoration:none;transition:transform .12s,border-color .12s}
#jeux .jx-card.big{grid-column:span 2;min-height:150px}
@media (max-width:480px){#jeux .jx-grid{grid-template-columns:1fr 1fr}#jeux .jx-card.big{grid-column:span 2}}
#jeux .jx-card:hover,#jeux .jx-card:focus-visible{border-color:#d9b46a;transform:translateY(-2px)}
#jeux .jx-card i{font-style:normal;font-size:30px;line-height:1.1}#jeux .jx-card b{font-size:16px;line-height:1.2}#jeux .jx-card span{font-size:12.5px;line-height:1.35;color:#f4f1eab0}
#jeux .jx-card em{margin-top:auto;font-style:normal;font-size:11px;font-weight:700;letter-spacing:.06em;color:#ffd36a}
#jeux h3{margin:18px 2px 8px;font-family:var(--serif,serif);color:var(--gold,#d9b46a);font-size:14px;letter-spacing:.16em}
#jeux .jx-frame{flex:1;position:relative;background:#000}
#jeux .jx-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}
#jeux .jx-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#d9b46a;font-size:18px;letter-spacing:.1em;pointer-events:none}
`;
let ov = null, onClose = null, cur = null;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function build() {
  if (ov) return;
  const st = document.createElement('style'); st.textContent = CSS; document.body.appendChild(st);
  ov = document.createElement('div'); ov.id = 'jeux'; ov.className = 'hidden'; document.body.appendChild(ov);
  ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'click', 'wheel', 'contextmenu'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
  // le clavier va au jeu choisi, pas à Lausanne (Échap revient à la liste puis ferme)
  addEventListener('keydown', e => { if (!isOpen()) return; e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); cur ? showList() : close(); } }, true);
  addEventListener('keyup', e => { if (isOpen()) e.stopPropagation(); }, true);
}
export const isOpen = () => !!(ov && !ov.classList.contains('hidden'));
function showList() {
  cur = null;
  const card = g => `<button type="button" class="jx-card${g.big ? ' big' : ''}" data-g="${g.id}" style="--c1:${g.c1};--c2:${g.c2}"><i>${g.ico}</i><b>${esc(g.name)}</b><span>${esc(g.d)}</span><em>▶ JOUER</em></button>`;
  const link = l => `<a class="jx-card" href="${l.href}" target="_blank" rel="noopener" style="--c1:#24242c;--c2:#0c0c10"><i>${l.ico}</i><b>${esc(l.name)}</b><span>${esc(l.d)}</span><em>↗ S’OUVRE À PART</em></a>`;
  ov.innerHTML = `<div class="jx-top"><b>📺 MES JEUX</b><button type="button" class="x">✕ Retour au salon</button></div>
  <div class="jx-scroll"><p class="jx-p">Tes jeux, sur la télé de l’appartement. Choisis-en un : il s’ouvre en plein écran, et le bouton en haut te ramène au salon.</p>
  <div class="jx-grid">${GAMES.map(card).join('')}</div>
  <h3>À OUVRIR À PART</h3><p class="jx-p">Ces versions sont trop grosses pour entrer dans la télé : elles s’ouvrent dans un autre onglet.</p>
  <div class="jx-grid">${LINKS.map(link).join('')}</div></div>`;
  ov.querySelector('.x').onclick = () => close();
  ov.querySelectorAll('[data-g]').forEach(b => b.onclick = () => play(b.dataset.g));
}
export function play(id) {
  const g = GAMES.find(x => x.id === id); if (!g) return;
  build(); cur = g; ov.classList.remove('hidden');
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  ov.innerHTML = `<div class="jx-top"><button type="button" class="back">‹ Mes jeux</button><b>${g.ico} ${esc(g.name)}</b><button type="button" class="x">✕ Salon</button></div><div class="jx-frame"><div class="jx-load">CHARGEMENT…</div><iframe title="${esc(g.name)}" allow="autoplay; fullscreen; gamepad" allowfullscreen></iframe></div>`;
  const f = ov.querySelector('iframe'); f.onload = () => { const l = ov.querySelector('.jx-load'); if (l) l.remove(); try { f.focus(); } catch (e) {} };
  f.src = g.src;
  ov.querySelector('.back').onclick = () => showList();
  ov.querySelector('.x').onclick = () => close();
}
export function openJeux(cb) { build(); onClose = cb || null; showList(); ov.classList.remove('hidden'); try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} }
export function close() { if (!ov) return; ov.classList.add('hidden'); ov.innerHTML = ''; cur = null; const cb = onClose; onClose = null; if (cb) try { cb(); } catch (e) {} }
export const JEUX = { GAMES, LINKS, openJeux, play, close, isOpen };
window.__JEUX = JEUX;
