// Cámara guiada con IA en el dispositivo (MediaPipe Pose). Las fotos de cuerpo no salen a ningún servicio de IA externo.
import { compress, localDate, localTime } from './lib.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
let landmarkerP = null;

async function getLandmarker() {
  if (!landmarkerP) {
    landmarkerP = (async () => {
      const { PoseLandmarker, FilesetResolver } = await import(MP + '/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(MP + '/wasm');
      return PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO', numPoses: 2
      });
    })().catch(e => { console.warn('Pose IA no disponible', e); landmarkerP = null; return null; });
  }
  return landmarkerP;
}

const LABEL = { frente: 'De frente', perfil_der: 'Perfil derecho', perfil_izq: 'Perfil izquierdo', espalda: 'De espalda', bascula: 'Tu báscula' };
const TIPS = {
  frente: 'Cuerpo completo, de frente, brazos ligeramente separados.',
  perfil_der: 'Gira a tu derecha: que se vea tu lado de perfil.',
  perfil_izq: 'Gira a tu izquierda: que se vea tu otro lado.',
  espalda: 'Date la vuelta: que se vea tu espalda completa.',
  bascula: 'Enfoca el número de la báscula con tus pies sobre ella.'
};

function silhouette(kind) {
  if (kind === 'bascula') return '<rect x="70" y="250" width="160" height="110" rx="16" stroke="#3ccf6e" stroke-width="3" stroke-dasharray="10 8" fill="none"/><rect x="115" y="275" width="70" height="30" rx="4" stroke="#3ccf6e" stroke-width="2" fill="none"/>';
  const side = kind.startsWith('perfil');
  const body = side
    ? '<circle cx="150" cy="95" r="30"/><path d="M135 128 Q160 124 168 140 L172 240 L162 330 L166 510 L146 510 L140 340 L132 250 L128 150 Z"/>'
    : '<circle cx="150" cy="92" r="32"/><path d="M110 140 Q150 128 190 140 L214 260 L200 264 L186 182 L188 320 L182 510 L160 510 L154 340 L146 340 L140 510 L118 510 L112 320 L114 182 L100 264 L86 260 Z"/>';
  return `<g stroke="#3ccf6e" stroke-width="3" stroke-dasharray="10 8" fill="none" stroke-linecap="round">${body}</g><line x1="70" y1="528" x2="230" y2="528" stroke="#3ccf6e" stroke-width="2"/>`;
}

function luminance(video, ctx) {
  ctx.drawImage(video, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  return s / (d.length / 4);
}

function evalPose(res, kind) {
  const poses = res?.landmarks || [];
  const out = { persona: poses.length === 1, cuerpo: false, posicion: false };
  if (poses.length !== 1) return out;
  const L = poses[0];
  const vis = (i) => (L[i].visibility ?? 1) > 0.5 && L[i].x > 0.02 && L[i].x < 0.98 && L[i].y > 0.01 && L[i].y < 0.99;
  const headIn = L[0].y > 0.01 && L[7].y > 0.0 && L[8].y > 0.0;
  const feet = (vis(27) || vis(28)) && (vis(29) || vis(30) || vis(31) || vis(32));
  out.cuerpo = headIn && feet;
  const sw = Math.abs(L[11].x - L[12].x);
  const torso = Math.abs((L[23].y + L[24].y) / 2 - (L[11].y + L[12].y) / 2) || 0.001;
  const ratio = sw / torso;
  const faceVis = ((L[0].visibility ?? 1) + (L[2].visibility ?? 1) + (L[5].visibility ?? 1)) / 3;
  if (kind === 'frente') out.posicion = ratio > 0.42 && faceVis > 0.6;
  else if (kind === 'espalda') out.posicion = ratio > 0.42 && faceVis < 0.6;
  else out.posicion = ratio < 0.33;
  out.ratio = Math.round(ratio * 100) / 100;
  return out;
}

export function openCamera({ kind, code, phase }) {
  return new Promise(async (resolve) => {
    const isScale = kind === 'bascula';
    let facing = isScale ? 'environment' : 'user';
    let stream = null, raf = 0, stopped = false, okSince = 0, countdown = 0, lastRun = 0;
    let checks = { persona: false, cuerpo: false, posicion: false, luz: false };
    let auto = !isScale;
    const el = document.createElement('div');
    el.className = 'cam';
    el.innerHTML = `
      <video playsinline muted autoplay></video>
      <svg class="ov" viewBox="0 0 300 560" preserveAspectRatio="xMidYMid meet">${silhouette(kind)}</svg>
      <div class="hud">
        <div class="row" style="justify-content:space-between">
          <span class="tag"><b>${LABEL[kind]}</b></span>
          <span class="tag code">${code} · ${localTime()}</span>
        </div>
        <span class="tag mut" style="max-width:80%">${TIPS[kind]}</span>
        ${isScale ? '' : `
        <span class="tag" data-k="persona"><i></i>Solo una persona</span>
        <span class="tag" data-k="cuerpo"><i></i>Cuerpo completo</span>
        <span class="tag" data-k="posicion"><i></i>Posición: ${LABEL[kind].toLowerCase()}</span>
        <span class="tag" data-k="luz"><i></i>Buena luz</span>`}
        <span class="tag hide" data-k="ia" style="background:#3a2a0a">La IA no cargó: el equipo revisará tu foto</span>
      </div>
      <div class="cnt hide" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:120px;font-weight:700;color:#fff;z-index:3;text-shadow:0 2px 20px #000"></div>
      <div class="ctrl">
        <div class="row" style="justify-content:space-between">
          <button class="btn sm dark" data-a="close">Cancelar</button>
          <button class="shutter" data-a="shoot" ${isScale ? '' : 'disabled'} aria-label="Tomar foto"><span></span></button>
          <button class="btn sm dark" data-a="flip">Girar cámara</button>
        </div>
        ${isScale ? '' : '<label class="row xs mut" style="justify-content:center;margin-top:10px;gap:8px"><input type="checkbox" data-a="auto" checked style="width:auto"> Disparo automático cuando todo esté en verde</label>'}
      </div>`;
    document.body.appendChild(el);
    const video = el.querySelector('video');
    const cnt = el.querySelector('.cnt');
    const shutter = el.querySelector('[data-a=shoot]');
    const lumCanvas = document.createElement('canvas'); lumCanvas.width = lumCanvas.height = 32;
    const lumCtx = lumCanvas.getContext('2d', { willReadFrequently: true });

    async function start() {
      if (stream) stream.getTracks().forEach(t => t.stop());
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1920 } }, audio: false });
        video.srcObject = stream; video.style.transform = facing === 'user' ? 'scaleX(-1)' : '';
        await video.play();
      } catch (e) {
        alert('No pudimos abrir la cámara. Revisa que la app tenga permiso de cámara en tu celular.');
        finish(null);
      }
    }
    function finish(val) {
      stopped = true; cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach(t => t.stop());
      el.remove(); resolve(val);
    }
    function paint() {
      el.querySelectorAll('[data-k]').forEach(t => { const k = t.dataset.k; if (k === 'ia') return; t.querySelector('i').className = checks[k] ? 'ok' : 'no'; });
      const all = checks.persona && checks.cuerpo && checks.posicion && checks.luz;
      shutter.disabled = !(isScale || all || checks.noia);
      return all;
    }
    async function loop() {
      if (stopped) return;
      raf = requestAnimationFrame(loop);
      if (isScale || video.readyState < 2) return;
      const now = performance.now();
      if (now - lastRun < 250) return;
      lastRun = now;
      const lum = luminance(video, lumCtx);
      checks.luz = lum > 55 && lum < 225;
      const lm = await getLandmarker();
      if (!lm) { checks.noia = true; el.querySelector('[data-k=ia]').classList.remove('hide'); paint(); return; }
      const res = lm.detectForVideo(video, now);
      Object.assign(checks, evalPose(res, kind));
      const all = paint();
      if (auto && all) {
        if (!okSince) okSince = now;
        if (!countdown && now - okSince > 1200) runCountdown();
      } else { okSince = 0; }
    }
    function runCountdown() {
      let n = 3; countdown = 1; cnt.classList.remove('hide'); cnt.textContent = n;
      const h = setInterval(() => {
        n--;
        const all = checks.persona && checks.cuerpo && checks.posicion && checks.luz;
        if (!all) { clearInterval(h); cnt.classList.add('hide'); countdown = 0; okSince = 0; return; }
        if (n <= 0) { clearInterval(h); cnt.classList.add('hide'); shoot(); }
        else cnt.textContent = n;
      }, 1000);
    }
    async function shoot() {
      const w = video.videoWidth, h = video.videoHeight;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (facing === 'user') { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(video, 0, 0, w, h); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const band = Math.round(h * 0.06);
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, h - band, w, band);
      ctx.fillStyle = '#ff5a1f'; ctx.fillRect(0, h - band, Math.round(w * 0.02), band);
      ctx.fillStyle = '#fff'; ctx.font = `600 ${Math.round(band * 0.42)}px Inter, sans-serif`; ctx.textBaseline = 'middle';
      ctx.fillText(`Celion R21 · ${code} · ${localDate()} ${localTime()} · ${LABEL[kind]}`, Math.round(w * 0.04), h - band / 2);
      const { blob } = await compress(c, 1280, 0.78);
      finish({ blob, checks: { ...checks, at: new Date().toISOString(), code, phase, facing } });
    }
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'close') finish(null);
      if (a === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; start(); }
      if (a === 'shoot' && !shutter.disabled) shoot();
    });
    el.addEventListener('change', (e) => { if (e.target.dataset.a === 'auto') auto = e.target.checked; });
    await start();
    if (!isScale) getLandmarker();
    loop();
  });
}

// Foto simple (comida): cámara o galería permitida
export function pickPhoto() {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
    i.onchange = async () => { const f = i.files?.[0]; if (!f) return resolve(null); const { blob } = await compress(f, 1024, 0.72); resolve(blob); };
    i.click();
  });
}
