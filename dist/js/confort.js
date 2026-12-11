// v46 confort de jeu : textes lisibles (plus de chevauchements sur téléphone ni sur PC),
// pouvoirs uniquement dans la bulle ⚡, menu ★ Plus avec les pouvoirs à débloquer.
let css = `
/* cadre doré des pouvoirs : il n'avait plus de position et recouvrait l'argent et l'heure */
#sup{position:absolute;top:calc(10px + var(--st,0px));left:50%;transform:translateX(-50%);width:290px;padding:6px 12px 7px;z-index:3;pointer-events:none;font-size:12px;line-height:1.25;text-shadow:0 1px 3px #000}
#sup .sh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;white-space:nowrap;overflow:hidden}
#sup-al{font-size:11px;color:#c9c2b2;letter-spacing:.05em}
#sup .sbar{height:5px;margin-top:4px;background:rgba(255,255,255,.14);overflow:hidden}
#sup .sbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd36a,#fff0b8);transition:width .3s}
#sup .sbar i.low{background:#ff8a3a}
#sup .sbar.heat i{background:linear-gradient(90deg,#ff9a3a,#ff3a3a)}
#sup .kbar{position:relative;height:4px;margin-top:6px;background:linear-gradient(90deg,#b8322a,#5a5a5a,#3a86d8)}
#sup .kbar i{position:absolute;top:-3px;width:3px;height:10px;background:#fff;transform:translateX(-50%);border-radius:2px}
#sup .kl{display:flex;justify-content:space-between;gap:6px;font-size:10px;color:#c9c2b2;margin-top:2px;white-space:nowrap}
#sup .kl b{color:#ffd36a;font-weight:600;overflow:hidden;text-overflow:ellipsis}
#sup-story{font-size:11px;margin-top:3px;color:#f2ece0}
#sup-fx,#sup-tok{font-size:11px;color:#ffd36a}
#sup-keys,#hint .keys{display:none!important}
#sup.off{opacity:.75}
/* anciens petits boutons et doublons qui traînaient en haut à gauche du téléphone */
.tbtn.sp,#t-act,#t-act-sel{display:none!important}
/* textes : un voile sombre derrière, jamais blanc sur blanc */
#ltray #obj,#toast,#prompt{text-shadow:0 1px 3px #000}
#toast{background:rgba(10,12,16,.82)!important;color:#f4efe4!important}
/* téléphone */
body.touch #sup{position:absolute}
body.touch #t-pow{right:calc(290px + var(--sr,0px))!important}
body.touch.pow-open #pbar:not(.hidden){right:calc(250px + var(--sr,0px))!important}
body.touch:has(#dialog:not(.hidden)) #ltray{visibility:hidden}
body.touch #dialog{left:calc(192px + var(--sl,0px))!important;right:calc(150px + var(--sr,0px))!important;width:auto!important;max-width:none!important;transform:none!important}
body.pow-open #dialog{opacity:.2;pointer-events:none}
body.touch #toast{max-width:46vw}
body.touch.menu-open #topbtns{top:calc(58px + var(--st,0px))!important;max-height:calc(100% - 70px);overflow-y:auto}
/* ordinateur : bulle ⚡ cliquable en bas à droite (touche Entrée pour l'ouvrir) */
body:not(.touch) #t-pow{position:absolute;right:calc(140px + var(--sr,0px));bottom:calc(14px + var(--sb,0px));pointer-events:auto;cursor:pointer;z-index:5}
body:not(.touch) #t-menu{display:none!important}
body:not(.touch) #pbar{display:none!important}
body.pow-open #pbar:not(.hidden){display:grid!important;grid-template-columns:repeat(3,66px);gap:5px;position:absolute;left:auto!important;top:auto!important;pointer-events:auto;padding:8px!important;border-radius:14px!important;background:rgba(10,12,16,.88)!important;border:1px solid rgba(255,211,106,.55)!important;z-index:8}
body:not(.touch).pow-open #pbar:not(.hidden){right:calc(110px + var(--sr,0px))!important;bottom:calc(84px + var(--sb,0px))!important}
body.pow-open #pbar-h{grid-column:1/-1;display:flex;flex-direction:row!important;justify-content:space-between;align-items:center}
body.pow-open #pbar-h span{display:inline!important;font-size:11px;letter-spacing:.2em;color:#ffd36a}
body.pow-open #pbar-onoff{writing-mode:horizontal-tb!important;height:26px!important;padding:0 12px!important;cursor:pointer}
body.pow-open #pbar .tbtn2.pb{width:66px!important;height:48px!important;position:static!important;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;color:#fff;cursor:pointer;user-select:none}
body.pow-open #pbar .tbtn2.pb i{font-size:20px;font-style:normal}
body.pow-open #pbar .tbtn2.pb.lock{opacity:.45}
#pb-more{border-color:rgba(255,211,106,.8)!important;color:#ffd36a!important}
/* menu ★ Plus / choix d'action */
#tmenu{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,92vw);max-height:86vh;overflow-y:auto;z-index:30;padding:10px 12px 12px;border:1px solid rgba(255,211,106,.5);color:#f4efe4;font-size:13px;box-shadow:0 10px 40px #000a;pointer-events:auto;-webkit-overflow-scrolling:touch}
#tmenu.hidden{display:none!important}
#tmenu{background:rgba(10,12,16,.97)!important}
body.pow-open:has(#tmenu:not(.hidden)) #pbar:not(.hidden){display:none!important}
#tmenu .tm-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
#tmenu .tm-h b{color:#ffd36a;letter-spacing:.08em;font-size:14px}
#tmenu button{font:inherit;color:#f4efe4;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.22);border-radius:10px;padding:8px 6px;cursor:pointer;touch-action:manipulation}
#tmenu .tm-x{padding:6px 14px;border-color:rgba(255,211,106,.6);color:#ffd36a}
#tmenu .tm-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px}
#tmenu .tm-g button.cur{background:rgba(255,211,106,.85);color:#120d06}
#tmenu .tm-s{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:12px 0 6px;flex-wrap:wrap}
#tmenu .tm-s b{color:#ffd36a;letter-spacing:.06em}#tmenu .tm-s span{color:#c9c2b2;font-size:12px}
#tmenu .tm-u{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
#tmenu .tm-u button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:8px 10px}
#tmenu .tm-u small{color:#c9c2b2;font-size:11px;line-height:1.25}
#tmenu .tm-u em{font-style:normal;font-weight:700;font-size:12px;color:#ffd36a;margin-top:3px}
#tmenu .tm-u button.can{border-color:rgba(255,211,106,.7);background:rgba(255,211,106,.12)}
#tmenu .tm-u button.lock{opacity:.6}#tmenu .tm-u button.lock em{color:#c9c2b2}
#tmenu p{color:#c9c2b2;font-size:12px;margin:10px 2px 0}
@media (max-height:420px){#tmenu{max-height:92vh;padding:8px 10px}#tmenu .tm-g button{padding:6px 4px}}

/* v47 téléphone en portrait : rien ne recouvre le bouton ⚡ ni l'arme, le haut de l'écran est rangé */
@media (orientation:portrait){
body.touch #weap{bottom:calc(96px + var(--sb,0px))!important;left:calc(12px + var(--sl,0px))!important;top:auto!important;right:auto!important}
body.touch #t-pow{right:auto!important;left:calc(24px + var(--sl,0px))!important;bottom:calc(14px + var(--sb,0px))!important}
body.touch #sup{top:calc(130px + var(--st,0px))!important;right:calc(12px + var(--sr,0px))!important;left:auto!important;transform:none!important;width:150px!important}
body.touch #dialog{top:calc(172px + var(--st,0px))!important;left:calc(12px + var(--sl,0px))!important;right:calc(12px + var(--sr,0px))!important}
body.touch #ltray{max-width:calc(100% - 150px)}
body.touch.pow-open #pbar:not(.hidden){right:auto!important;left:calc(12px + var(--sl,0px))!important;bottom:calc(150px + var(--sb,0px))!important}
body.touch.menu-open #topbtns{top:calc(130px + var(--st,0px))!important}
}
/* v48 : bouton Bouclier à la place du Turbo, même taille */
#pb-shield{width:66px!important;height:46px!important}#pb-shield i{font-size:19px!important}#pb-shield span{font-size:12px!important}
/* v48 : point de visée au centre (tirs, interactions) : blanc, rouge sur un ennemi, doré quand une action est possible */
#dot{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.6),0 0 6px rgba(0,0,0,.35);pointer-events:none;z-index:4;transition:transform .12s,background .12s}
#dot.tgt{background:#ff3b3b;transform:scale(1.6)}
#dot.civ{background:#ffb0a0;transform:scale(1.25)}
#dot.act{background:#ffd36a;transform:scale(1.5)}
#dot.hidden,body:has(#cross:not(.hidden)) #dot{display:none}
/* paysage très bas (barre d'adresse, app) : textes plus compacts pour ne pas toucher les boutons */
@media (orientation:landscape) and (max-height:380px){
body.touch #mini{width:74px!important;height:74px!important}
body.touch #weap{bottom:calc(14px + var(--sb,0px))!important}
body.touch #ltray{max-width:min(240px,34vw)}
body.touch #toast{font-size:12px!important}
}
`;
{ const c = document.getElementById('cross'); if (c && !document.getElementById('dot')) { const d = document.createElement('div'); d.id = 'dot'; d.className = 'hidden'; c.after(d); } }
// v55 : en voiture sur téléphone, la barre BOOST / SUPER-SAUT passe à gauche (à côté de l'arme) et le compteur en haut au centre,
// pour ne plus recouvrir Tél., Sprint, le tir ni la mini-carte.
css += `
body.touch #cbar{right:auto!important;left:calc(140px + var(--sl,0px))!important;bottom:calc(8px + var(--sb,0px))!important}
body.touch #speed{right:auto!important;left:calc(142px + var(--sl,0px))!important;top:auto!important;bottom:calc(72px + var(--sb,0px))!important;font-size:24px!important;text-align:left!important;pointer-events:none}
body.touch #speed .dmgw{margin:0;width:100px}
body.touch #cbar .tbtn2.pb{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:1px!important;padding:0 2px!important;overflow:hidden}
body.touch #cbar .tbtn2.pb span{font-size:9px!important;white-space:nowrap;letter-spacing:0!important;line-height:1.1}
body.touch #cbar .tbtn2.pb i{font-size:15px;line-height:1;font-style:normal}
@media (orientation:landscape) and (max-height:340px){body.touch #b-fire{right:calc(154px + var(--sr,0px))!important;bottom:calc(158px + var(--sb,0px))!important;width:60px!important;height:60px!important}body.touch:has(#dialog:not(.hidden)) #b-fire{visibility:hidden}}
@media (orientation:portrait){body.touch #cbar{flex-direction:column;left:calc(10px + var(--sl,0px))!important;bottom:calc(150px + var(--sb,0px))!important}body.touch #cbar .tbtn2.pb{width:74px!important;height:46px!important}body.touch #speed{left:calc(12px + var(--sl,0px))!important;bottom:calc(262px + var(--sb,0px))!important}body.touch #b-lights{bottom:calc(170px + var(--sb,0px))!important}}
`;
const st = document.createElement('style'); st.id = 'confort-css'; st.textContent = css; (document.body || document.head).appendChild(st); // après le <style> de la page, pour passer devant à égalité
