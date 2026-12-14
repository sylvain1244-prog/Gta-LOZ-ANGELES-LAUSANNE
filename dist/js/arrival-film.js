// L'avant-scène facultative d'Ouchy. Elle ne lit ni n'écrit la sauvegarde.
const filmURL = new URL('../assets/ouchy/kaito-chute-v4.mp4', import.meta.url).href;

export function shouldPlayArrivalFilm(continuing, memory, seen, alreadyMet) {
  return !continuing && !memory && !seen && !alreadyMet;
}

export function playArrivalFilm() {
  if (document.hidden || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    return Promise.resolve('disabled');

  return new Promise(resolve => {
    const modal = document.createElement('dialog');
    if (typeof modal.showModal !== 'function') return resolve('unsupported');
    const video = document.createElement('video');
    const controls = document.createElement('div');
    const skip = document.createElement('button');
    const sound = document.createElement('button');
    const style = (element, css) => { element.style.cssText = css; };
    modal.id = 'arrival-film';
    modal.setAttribute('aria-label', 'La chute de Kaito');
    style(modal, 'position:fixed;inset:0;margin:0;padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;background:black;color:white;overflow:hidden;');
    style(video, 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;');
    style(controls, 'position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;justify-content:flex-end;gap:10px;');
    for (const button of [sound, skip]) {
      button.type = 'button';
      style(button, 'min-height:44px;padding:9px 13px;border-radius:8px;border:1px solid #98b4cd;background:#152231;color:white;font:600 14px system-ui;cursor:pointer;');
    }
    skip.textContent = 'Passer';
    sound.textContent = 'Activer le son';
    sound.setAttribute('aria-pressed', 'false');
    skip.autofocus = true;
    video.muted = true; // La lecture suit un chargement; Chrome peut refuser l'audio automatique.
    video.playsInline = true;
    video.preload = 'auto';

    let done = false, startupTimer, totalTimer;
    const finish = reason => {
      if (done) return;
      done = true;
      clearTimeout(startupTimer);
      clearTimeout(totalTimer);
      document.removeEventListener('visibilitychange', background);
      window.removeEventListener('pagehide', leave);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
        if (modal.open) modal.close();
      } catch {}
      modal.remove();
      resolve(reason);
    };
    const background = () => { if (document.hidden) finish('background'); };
    const leave = () => finish('background');
    skip.addEventListener('click', () => finish('skipped'));
    sound.addEventListener('click', () => {
      video.muted = !video.muted;
      sound.textContent = video.muted ? 'Activer le son' : 'Couper le son';
      sound.setAttribute('aria-pressed', String(!video.muted));
    });
    modal.addEventListener('cancel', event => { event.preventDefault(); finish('skipped'); });
    modal.addEventListener('close', () => finish('skipped'));
    video.addEventListener('ended', () => finish('ended'));
    video.addEventListener('error', () => finish('unavailable'));
    video.addEventListener('playing', () => clearTimeout(startupTimer));
    controls.append(sound, skip);
    modal.append(video, controls);
    try {
      document.body.append(modal);
      modal.showModal();
      document.addEventListener('visibilitychange', background);
      window.addEventListener('pagehide', leave);
      startupTimer = setTimeout(() => finish('unavailable'), 4500);
      totalTimer = setTimeout(() => finish('timeout'), 13500);
      video.src = filmURL;
      Promise.resolve(video.play()).catch(() => finish('unavailable'));
    } catch { finish('unavailable'); }
  });
}
