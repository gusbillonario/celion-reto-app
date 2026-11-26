import { sb, S, $, esc, initials, toast, go, challengeDay, fmtDate, dayCode, localDate, KIT, EXTRA_PRODUCTS, PROTOCOLS,
  dailyItems, doneSet, streak, constancy, toggleCheck, upload, signed, callAI, loadAll, isAdmin, isStandalone, isIOS, waLink, userProducts } from './lib.js';
import { openCamera, pickPhoto } from './camera.js';
import { APP_URL, STORE_URL, VAPID_PUBLIC_KEY } from './config.js';

const app = $('#app');
const tabs = $('#tabs');
const I = {
  back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
  flame: '<svg class="ic" viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3.5 2.4-5 2.4-7.4 1.2 1.2 2.4 2.2 3.6 2.2 0-2.4-1.2-4.6 0-6.8z"/></svg>',
  cam: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  star: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.3 6.8 19.1l1-5.8L3.5 9.2l5.9-.8z"/></svg>',
  box: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/></svg>',
  bell: '<svg class="ic" viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
  heart: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z"/></svg>',
  share: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3v13M7 8l5-5 5 5M5 21h14"/></svg>'
};

// ---------- Render ----------
let actions = {};
function render(html, acts = {}, { tab = null, full = false } = {}) {
  app.innerHTML = html; actions = acts;
  app.classList.toggle('full', full || !tab);
  tabs.hidden = !tab;
  tabs.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  window.scrollTo(0, 0);
}
app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const f = actions[t.dataset.act]; if (f) { e.preventDefault(); f(t, e); }
});
const topbar = (back, n) => `<div class="top"><a class="icon-btn" href="${back}" aria-label="Regresar">${I.back}</a>${n ? `<div class="steps">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div><span class="xs mut">${n} de 5</span>` : ''}</div>`;
const busy = (btn, on, label) => { if (!btn) return; btn.disabled = on; if (label) btn.textContent = label; };

// ---------- Rutas ----------
const routes = {};
async function route() {
  const [, name = '', ...rest] = (location.hash || '#/').split('/');
  const logged = !!S.session;
  const open = ['bienvenida', 'registro', 'entrar', 'recuperar'];
  if (!logged && !open.includes(name)) return go('/bienvenida');
  if (logged && open.includes(name)) return go('/inicio');
  if (logged && !S.enrollment && !['inscripcion', 'perfil', 'admin'].includes(name)) return go('/inscripcion/1');
  const fn = routes[name] || routes.inicio;
  try { await fn(...rest); } catch (e) { console.error(e); render(`<div class="card"><b>Algo salió mal</b><p class="mut sm" style="margin-top:6px">${esc(e.message || e)}</p><button class="btn" style="margin-top:14px" data-act="r">Reintentar</button></div>`, { r: () => location.reload() }); }
}
window.addEventListener('hashchange', route);

// ---------- Bienvenida (sin sesión) ----------
const PRIZES = [['1er lugar', 'Gran premio'], ['2º lugar', 'Premio'], ['3er lugar', 'Kit Celion']];
routes.bienvenida = async () => {
  const ch = S.challenge;
  let spots = null;
  try { const { data } = await sb.rpc('spots_left'); spots = data; } catch { }
  S.onb.member_type = S.onb.member_type || 'socio';
  const draw = () => render(`
    <div class="c" style="margin-top:8px"><div class="brand">celion <i>Life</i></div></div>
    <div class="card or c" style="margin-top:18px">
      ${S.inviter ? `<div class="av" style="width:60px;height:60px;margin:0 auto;font-size:20px;border:2px solid var(--or)">${esc(initials(S.inviter))}</div>
      <p class="sm" style="color:var(--or3);margin-top:10px">${esc(S.inviter)} te invitó al</p>` : '<p class="sm" style="color:var(--or3)">Estás invitado al</p>'}
      <h1 style="margin-top:4px">Reto Celion <span style="color:var(--or)">21 Días</span></h1>
      ${ch ? `<p class="sm mut">Arranca el ${esc(fmtDate(ch.start_date))}</p>` : ''}
      ${spots !== null ? `<p class="sm" style="margin-top:8px"><span class="pill or">Quedan ${spots} de ${ch?.max_participants || 100} lugares</span></p>` : ''}
    </div>
    <h2>Así funciona</h2>
    <div class="list">
      ${[['Elige tus productos Celion', 'Un protocolo o mínimo 3 productos.'], ['Registra tu punto de partida', 'Fotos guiadas con IA, peso y cintura.'], ['Cumple tus 4 pilares cada día', 'Productos, alimentación, ejercicio y descanso. Te recordamos todo.'], ['Sube tus resultados el día 21', 'El jurado elige las mejores transformaciones.']].map((s, i) => `
      <div class="li"><span class="pill or" style="min-width:26px;text-align:center">${i + 1}</span><div class="grow"><b>${s[0]}</b><p class="xs mut">${s[1]}</p></div></div>`).join('')}
    </div>
    <h2>¿Cómo vas a participar?</h2>
    <button class="opt ${S.onb.member_type === 'socio' ? 'on' : ''}" data-act="type" data-v="socio"><div class="grow"><b>Soy socio Celion</b><p class="xs mut">Mis pedidos van a mi oficina virtual.</p></div><span class="dot"></span></button>
    <button class="opt ${S.onb.member_type === 'cliente' ? 'on' : ''}" data-act="type" data-v="cliente"><div class="grow"><b>Soy cliente y quiero participar</b><p class="xs mut">${S.inviter ? esc(S.inviter) + ' será tu patrocinador para pedir productos.' : 'Tu patrocinador te ayuda con tus pedidos.'}</p></div><span class="dot"></span></button>
    <div class="bottom">
      <a class="btn" href="#/registro">Crear mi cuenta y unirme</a>
      <p class="c sm" style="margin-top:10px"><a href="#/entrar">Ya tengo cuenta · Entrar</a></p>
    </div>`, { type: (t) => { S.onb.member_type = t.dataset.v; draw(); } }, { full: true });
  draw();
};

routes.registro = () => {
  render(`
    ${topbar('#/bienvenida')}
    <h1>Crea tu cuenta</h1>
    <p class="mut sm">Participas como <b style="color:var(--or2)">${S.onb.member_type === 'cliente' ? 'cliente' : 'socio Celion'}</b>${S.inviter ? ' · te invitó ' + esc(S.inviter) : ''}.</p>
    <label class="f"><span>Nombre completo</span><input id="n" autocomplete="name"></label>
    <label class="f"><span>WhatsApp (con lada)</span><input id="w" type="tel" inputmode="tel" placeholder="+52 55 1234 5678" autocomplete="tel"></label>
    <label class="f"><span>Correo</span><input id="e" type="email" autocomplete="email" autocapitalize="off"></label>
    <label class="f"><span>Crea una contraseña (mínimo 6 caracteres)</span><input id="p" type="password" autocomplete="new-password"></label>
    <div id="err" class="err"></div>
    <div class="bottom"><button class="btn" data-act="go">Crear cuenta</button></div>`, {
    go: async (b) => {
      const v = { n: $('#n').value.trim(), w: $('#w').value.trim(), e: $('#e').value.trim(), p: $('#p').value };
      const err = $('#err');
      if (v.n.length < 3) return err.textContent = 'Escribe tu nombre completo.';
      if (v.w.replace(/\D/g, '').length < 10) return err.textContent = 'Escribe tu WhatsApp con lada.';
      if (!/^\S+@\S+\.\S+$/.test(v.e)) return err.textContent = 'Revisa tu correo.';
      if (v.p.length < 6) return err.textContent = 'La contraseña debe tener al menos 6 caracteres.';
      busy(b, true, 'Creando tu cuenta…');
      const { data, error } = await sb.auth.signUp({ email: v.e, password: v.p, options: { data: { full_name: v.n, whatsapp: v.w, member_type: S.onb.member_type || 'cliente', ref: S.ref || '' } } });
      if (error) { busy(b, false, 'Crear cuenta'); return err.textContent = /registered/i.test(error.message) ? 'Ese correo ya tiene cuenta. Entra con tu contraseña.' : error.message; }
      if (!data.session) { busy(b, false, 'Crear cuenta'); return err.textContent = 'Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego entra aquí.'; }
      await loadAll(); go('/inscripcion/1');
    }
  }, { full: true });
};

routes.entrar = () => {
  render(`
    ${topbar('#/bienvenida')}
    <h1>Entrar</h1>
    <label class="f"><span>Correo</span><input id="e" type="email" autocomplete="email" autocapitalize="off"></label>
    <label class="f"><span>Contraseña</span><input id="p" type="password" autocomplete="current-password"></label>
    <div id="err" class="err"></div>
    <div class="bottom"><button class="btn" data-act="go">Entrar</button>
    <p class="c sm" style="margin-top:10px"><a href="#/recuperar">Olvidé mi contraseña</a></p></div>`, {
    go: async (b) => {
      busy(b, true, 'Entrando…');
      const { error } = await sb.auth.signInWithPassword({ email: $('#e').value.trim(), password: $('#p').value });
      if (error) { busy(b, false, 'Entrar'); return $('#err').textContent = 'Correo o contraseña incorrectos.'; }
      await loadAll(); go('/inicio');
    }
  }, { full: true });
};

routes.recuperar = () => {
  render(`${topbar('#/entrar')}<h1>Recuperar contraseña</h1><p class="mut sm">Te mandamos un enlace a tu correo.</p>
    <label class="f"><span>Correo</span><input id="e" type="email" autocapitalize="off"></label><div id="err" class="err"></div>
    <div class="bottom"><button class="btn" data-act="go">Enviar enlace</button></div>`, {
    go: async (b) => {
      busy(b, true);
      const { error } = await sb.auth.resetPasswordForEmail($('#e').value.trim(), { redirectTo: APP_URL + '#/perfil' });
      busy(b, false, 'Enviar enlace');
      $('#err').textContent = error ? error.message : 'Listo. Revisa tu correo (y la carpeta de spam).';
    }
  }, { full: true });
};

// ---------- Inscripción guiada ----------
routes.inscripcion = async (step = '1') => {
  const p = S.profile; if (!p) return go('/bienvenida');
  const o = S.onb;
  if (!o.loaded) Object.assign(o, { loaded: true, products: [...(p.products || [])], protocol: p.protocol || null, goal: p.goal, level: p.level || 'Intermedio', diet: p.diet || 'Con carne y pescado', cooks: p.cooks || 'A veces', country: p.country || 'México', wake: (p.wake_time || '06:30').slice(0, 5), office: p.office_url || '' });

  if (step === '1') {
    const draw = () => {
      const prods = new Set(o.products); const okP = !!o.protocol || prods.size >= 3;
      render(`
        ${topbar('#/bienvenida', 1)}
        <h1>¿Con qué harás tu reto?</h1><p class="mut sm">Un protocolo, mínimo 3 productos, o un protocolo más productos extra.</p>
        <h2 style="color:var(--or)">Protocolos</h2>
        ${PROTOCOLS.map(x => `<button class="opt ${o.protocol === x.id ? 'on' : ''}" data-act="proto" data-v="${x.id}"><div class="grow"><b>${x.name}</b><p class="xs mut">${x.d}</p></div><span class="dot"></span></button>`).join('')}
        <h2>Productos sueltos o extra</h2>
        <div class="chips">${[...KIT, ...EXTRA_PRODUCTS].map(x => `<button class="chip ${prods.has(x) ? 'on' : ''}" data-act="prod" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
        <div class="card" style="margin-top:16px"><p class="xs mut">Tu reto incluye</p><p style="font-weight:600;margin-top:4px">${esc([o.protocol ? PROTOCOLS.find(x => x.id === o.protocol).name : null, ...o.products].filter(Boolean).join(' + ') || 'Nada elegido todavía')}</p>
        <p class="xs" style="margin-top:6px;color:${okP ? 'var(--ok)' : 'var(--warn)'}">${okP ? 'Cumple el requisito del reto' : 'Elige un protocolo o mínimo 3 productos'}</p></div>
        <div class="bottom"><button class="btn" data-act="next" ${okP ? '' : 'disabled'}>Continuar</button></div>`, {
        proto: (t) => { o.protocol = o.protocol === t.dataset.v ? null : t.dataset.v; draw(); },
        prod: (t) => { const v = t.dataset.v; o.products = prods.has(v) ? o.products.filter(x => x !== v) : [...o.products, v]; draw(); },
        next: async (b) => { busy(b, true, 'Guardando…'); const { error } = await sb.from('profiles').update({ products: o.products, protocol: o.protocol }).eq('id', p.id); if (error) { busy(b, false, 'Continuar'); return toast(error.message); } Object.assign(p, { products: o.products, protocol: o.protocol }); go('/inscripcion/2'); }
      }, { full: true });
    };
    return draw();
  }

  if (step === '2') {
    const grp = (key, opts, sub) => `<div class="${opts.length === 3 ? 'grid3' : 'grid2'}" style="margin-top:8px">${opts.map((x, i) => `<button class="opt ${o[key] === x ? 'on' : ''}" style="margin:0;flex-direction:column;align-items:flex-start;gap:2px;padding:12px" data-act="set" data-k="${key}" data-v="${esc(x)}"><b class="sm">${esc(x)}</b>${sub ? `<span class="xs mut">${sub[i]}</span>` : ''}</button>`).join('')}</div>`;
    const draw = () => render(`
      ${topbar('#/inscripcion/1', 2)}
      <h1>Armemos tu plan</h1><p class="mut sm">Con esto ajustamos tu menú, tu rutina y tus recordatorios.</p>
      <h2>Tu objetivo</h2>${grp('goal', ['Bajar de peso y grasa', 'Tonificar y ganar energía', 'Mejorar hábitos y salud'])}
      <h2>Tu nivel de ejercicio</h2>${grp('level', ['Principiante', 'Intermedio', 'Avanzado'], ['15–20 min', '25–35 min', '35–45 min'])}
      <h2>Tu alimentación</h2>${grp('diet', ['Con carne y pescado', 'Vegetariana', 'Vegana'])}
      <h2>¿Cocinas tú?</h2>${grp('cooks', ['Sí, cocino', 'A veces', 'Casi no'], ['Recetas sencillas', 'Rápidas, 15 min', 'Súper y comer fuera'])}
      <div class="grid2"><label class="f"><span>País</span><select id="country">${['México', 'Estados Unidos', 'Colombia', 'Perú', 'Ecuador', 'Guatemala', 'El Salvador', 'Venezuela', 'Otro'].map(c => `<option ${o.country === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="f"><span>¿A qué hora despiertas?</span><input id="wake" type="time" value="${esc(o.wake)}"></label></div>
      ${p.member_type === 'socio' ? `<label class="f"><span>Link de tu oficina virtual o tienda (opcional)</span><input id="office" type="url" placeholder="https://…" value="${esc(o.office)}"></label>` : ''}
      <div id="err" class="err"></div>
      <div class="bottom"><button class="btn" data-act="next">Continuar</button></div>`, {
      set: (t) => { o.country = $('#country').value; o.wake = $('#wake').value; if ($('#office')) o.office = $('#office').value; o[t.dataset.k] = t.dataset.v; draw(); },
      next: async (b) => {
        o.country = $('#country').value; o.wake = $('#wake').value || '06:30'; if ($('#office')) o.office = $('#office').value.trim();
        if (!o.goal) return $('#err').textContent = 'Elige tu objetivo.';
        busy(b, true, 'Guardando…');
        const upd = { goal: o.goal, level: o.level, diet: o.diet, cooks: o.cooks, country: o.country, wake_time: o.wake, office_url: o.office || null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City' };
        const { error } = await sb.from('profiles').update(upd).eq('id', p.id);
        if (error) { busy(b, false, 'Continuar'); return toast(error.message); }
        Object.assign(p, upd); go('/inscripcion/3');
      }
    }, { full: true });
    return draw();
  }

  if (step === '3') {
    return render(`
      ${topbar('#/inscripcion/2', 3)}
      <h1>Antes de empezar</h1>
      <div class="card"><b>Aviso de privacidad</b><p class="sm mut" style="margin-top:6px">Tus fotos de cuerpo, peso y medidas son privadas: solo las ven tú y el comité del reto para calificar. Las fotos de cuerpo las revisa una IA dentro de tu celular. La foto de tu báscula y de tus comidas se analiza con un servicio de IA para leer el número y estimar calorías. En la comunidad solo aparece lo que tú decides publicar. Tus datos se usan únicamente para administrar el reto.</p></div>
      <div class="card"><b>Aviso médico</b><p class="sm mut" style="margin-top:6px">Este reto no sustituye la orientación médica. Los productos Celion son suplementos alimenticios, no medicamentos. Consulta a tu médico antes de iniciar, en especial si tienes alguna condición médica, tomas medicamentos o estás embarazada. Los resultados varían en cada persona.</p></div>
      <label class="opt" style="cursor:pointer"><input type="checkbox" id="c1" style="width:22px;height:22px;flex-shrink:0"><span class="sm">Soy mayor de 18 años y acepto el aviso de privacidad y el aviso médico.</span></label>
      <label class="opt" style="cursor:pointer"><input type="checkbox" id="c2" style="width:22px;height:22px;flex-shrink:0"><span class="sm">Autorizo que el comité revise mis fotos y medidas para calificar el reto.</span></label>
      <div id="err" class="err"></div>
      <div class="bottom"><button class="btn" data-act="go">Inscribirme al reto</button></div>`, {
      go: async (b) => {
        if (!$('#c1').checked || !$('#c2').checked) return $('#err').textContent = 'Necesitas aceptar ambas casillas para participar.';
        busy(b, true, 'Inscribiendo…');
        const { error } = await sb.from('enrollments').insert({ user_id: p.id, challenge_id: S.challenge.id });
        if (error && !/duplicate/.test(error.message)) { busy(b, false, 'Inscribirme al reto'); return $('#err').textContent = /CUPO_LLENO/.test(error.message) ? 'Lo sentimos: el cupo del reto ya está lleno.' : error.message; }
        await loadAll(); go('/evidencia/inicial');
      }
    }, { full: true });
  }
};

// ---------- Evidencia (inicial y final) ----------
const KINDS = [['frente', 'Frente'], ['perfil_der', 'Perfil der.'], ['perfil_izq', 'Perfil izq.'], ['espalda', 'Espalda']];
routes.evidencia = async (phase = 'inicial') => {
  const p = S.profile, ch = S.challenge;
  const ev = () => Object.fromEntries(S.evidence.filter(e => e.phase === phase).map(e => [e.kind, e]));
  const code = dayCode(ch.id + p.id);
  const paths = S.evidence.filter(e => e.phase === phase && e.image_path).map(e => e.image_path);
  const urls = await signed('evidencia', paths);
  let scaleRead = null;
  const draw = () => {
    const E = ev(); const nPhotos = KINDS.filter(k => E[k[0]]).length;
    const weight = E.bascula?.weight_kg ?? scaleRead ?? '';
    const waist = E.cintura?.waist_cm ?? '';
    const complete = nPhotos === 4 && E.bascula?.weight_kg && E.cintura?.waist_cm;
    render(`
      ${phase === 'inicial' && S.enrollment?.status === 'pending_evidence' ? topbar('#/inicio', 4) : topbar('#/inicio')}
      <h1>${phase === 'inicial' ? 'Tu punto de partida' : 'Tu evidencia final'}</h1>
      <p class="mut sm">Código de hoy: <b style="color:var(--or2)">${code}</b>. Aparece en cada foto.</p>
      <div class="card"><div class="row" style="justify-content:space-between"><b>Tus 4 fotos</b><span class="pill ${nPhotos === 4 ? 'ok' : 'or'}">${nPhotos} de 4</span></div>
        <div class="thumbs">${KINDS.map(([k, l]) => `<div class="thumb ${E[k] ? 'has' : ''}" data-act="shoot" data-k="${k}" style="${E[k] && urls[E[k].image_path] ? `background-image:url('${urls[E[k].image_path]}')` : ''}">${E[k] ? '✓ ' : ''}${l}</div>`).join('')}</div>
        <p class="xs mut" style="margin-top:10px">Toca cada recuadro. La cámara te guía y dispara sola cuando tu posición está bien. Ropa ajustada, fondo liso y buena luz.</p></div>
      <div class="card"><div class="row"><div class="grow"><b>Peso</b><p class="xs mut">Toma foto de tu báscula: la IA lee el número.</p></div><button class="btn sm" data-act="scale">${I.cam} ${E.bascula ? 'Repetir' : 'Foto'}</button></div>
        <label class="f"><span>Peso en kg ${E.bascula?.ai_checks?.ai_read ? '(leído por IA, corrígelo si no coincide)' : ''}</span><input id="kg" type="number" inputmode="decimal" step="0.1" value="${esc(weight)}" placeholder="Ej. 82.4"></label></div>
      <div class="card"><b>Cintura</b><p class="xs mut">A la altura del ombligo, sin apretar, después de exhalar.</p>
        <label class="f"><span>Medida en cm</span><input id="cm" type="number" inputmode="decimal" step="0.5" value="${esc(waist)}" placeholder="Ej. 96"></label></div>
      <div id="err" class="err"></div>
      <div class="bottom"><button class="btn" data-act="save">${complete ? 'Guardar cambios' : 'Guardar mi evidencia'}</button></div>`, {
      shoot: async (t) => {
        const kind = t.dataset.k;
        const r = await openCamera({ kind, code, phase }); if (!r) return;
        toast('Subiendo foto…');
        try {
          const path = `${p.id}/${ch.id}/${phase}/${kind}.jpg`;
          await upload('evidencia', path, r.blob);
          const row = { user_id: p.id, challenge_id: ch.id, phase, kind, image_path: path, day_code: code, ai_checks: r.checks, review_status: 'pending' };
          const { error } = await sb.from('evidence').upsert(row, { onConflict: 'user_id,challenge_id,phase,kind' }); if (error) throw error;
          S.evidence = S.evidence.filter(e => !(e.phase === phase && e.kind === kind)).concat(row);
          urls[path] = URL.createObjectURL(r.blob); toast('Foto guardada'); draw();
        } catch (e) { toast('No se pudo subir: ' + e.message); }
      },
      scale: async () => {
        const r = await openCamera({ kind: 'bascula', code, phase }); if (!r) return;
        toast('Leyendo tu báscula con IA…', 4000);
        const path = `${p.id}/${ch.id}/${phase}/bascula.jpg`;
        try {
          await upload('evidencia', path, r.blob);
          let ai = null; try { ai = await callAI('scale', 'evidencia', path); } catch (e) { console.warn(e); }
          const kg = ai?.weight_kg ?? null;
          scaleRead = kg;
          const row = { user_id: p.id, challenge_id: ch.id, phase, kind: 'bascula', image_path: path, day_code: code, weight_kg: kg, ai_checks: { ...r.checks, ai_read: kg, ai_unit: ai?.unit, ai_note: ai?.note }, review_status: 'pending' };
          const { error } = await sb.from('evidence').upsert(row, { onConflict: 'user_id,challenge_id,phase,kind' }); if (error) throw error;
          S.evidence = S.evidence.filter(e => !(e.phase === phase && e.kind === 'bascula')).concat(row);
          toast(kg ? `La IA leyó ${kg} kg. Confírmalo.` : 'No pudimos leer el número. Escríbelo tú.'); draw();
        } catch (e) { toast('No se pudo subir: ' + e.message); }
      },
      save: async (b) => {
        const kg = parseFloat($('#kg').value), cm = parseFloat($('#cm').value); const E = ev();
        if (KINDS.some(([k]) => !E[k])) return $('#err').textContent = 'Te faltan fotos.';
        if (!E.bascula) return $('#err').textContent = 'Toma la foto de tu báscula.';
        if (!(kg > 30 && kg < 300)) return $('#err').textContent = 'Revisa tu peso.';
        if (!(cm > 40 && cm < 200)) return $('#err').textContent = 'Revisa tu medida de cintura.';
        busy(b, true, 'Guardando…');
        const u1 = await sb.from('evidence').update({ weight_kg: kg }).match({ user_id: p.id, challenge_id: ch.id, phase, kind: 'bascula' });
        const u2 = await sb.from('evidence').upsert({ user_id: p.id, challenge_id: ch.id, phase, kind: 'cintura', waist_cm: cm, day_code: code, review_status: 'pending' }, { onConflict: 'user_id,challenge_id,phase,kind' });
        if (u1.error || u2.error) { busy(b, false, 'Guardar mi evidencia'); return toast((u1.error || u2.error).message); }
        if (phase === 'inicial' && S.enrollment.status === 'pending_evidence') await sb.from('enrollments').update({ status: 'in_review' }).match({ user_id: p.id, challenge_id: ch.id });
        if (phase === 'final') await sb.from('enrollments').update({ status: 'finished' }).match({ user_id: p.id, challenge_id: ch.id });
        await loadAll();
        toast('Evidencia guardada');
        go(phase === 'inicial' && !localStorage.getItem('r21_setup') ? '/instalar' : '/inicio');
      }
    }, { full: true });
  };
  draw();
};

// ---------- Instalar app + notificaciones ----------
function b64ToU8(b64) { const p = '='.repeat((4 - b64.length % 4) % 4); const s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...s].map(c => c.charCodeAt(0))); }
async function enablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error(isIOS() ? 'Primero agrega la app a tu pantalla de inicio y ábrela desde ahí.' : 'Tu navegador no permite notificaciones.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('No diste permiso de notificaciones. Puedes activarlo en los ajustes de tu celular.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(VAPID_PUBLIC_KEY) });
  const j = sub.toJSON();
  const { error } = await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, user_id: S.profile.id, p256dh: j.keys.p256dh, auth: j.keys.auth });
  if (error) throw error;
}
routes.instalar = () => {
  const ios = isIOS(), standalone = isStandalone();
  const pushOn = 'Notification' in window && Notification.permission === 'granted';
  render(`
    ${topbar('#/inicio', 5)}
    <h1>No pierdas tu racha</h1>
    <p class="mut sm">Te recordamos tus productos, tu comida, tu entrenamiento y tu descanso a la hora de tu plan.</p>
    ${ios && !standalone ? `
      <div class="card or"><b>Paso 1 · Agrega la app a tu pantalla de inicio</b>
      <ol class="sm" style="margin:10px 0 0;padding-left:18px;line-height:1.7">
        <li>Toca el botón <b>Compartir</b> ${I.share} abajo en Safari.</li>
        <li>Elige <b>Agregar a pantalla de inicio</b>.</li>
        <li>Abre la app <b>Reto R21</b> desde tu pantalla de inicio.</li>
        <li>Ahí activa los recordatorios.</li></ol>
      <p class="xs" style="margin-top:10px;color:var(--or3)">En iPhone las notificaciones solo funcionan desde la app instalada.</p></div>` : `
      <div class="card ${pushOn ? '' : 'or'}"><div class="row"><span style="color:var(--or)">${I.bell}</span><div class="grow"><b>${pushOn ? 'Recordatorios activados' : 'Activa tus recordatorios'}</b><p class="xs mut">Unas 6 a 8 al día, a la hora de tu plan.</p></div></div>
      ${pushOn ? '' : '<button class="btn" style="margin-top:12px" data-act="push">Activar recordatorios</button>'}</div>
      ${!standalone && !ios ? '<p class="xs mut" style="margin-top:10px">Consejo: en el menú de tu navegador elige "Instalar app" o "Agregar a pantalla principal".</p>' : ''}`}
    <div id="err" class="err"></div>
    <div class="bottom"><button class="btn ${pushOn ? '' : 'ghost'}" data-act="done">${pushOn ? 'Terminar' : 'Lo hago después'}</button></div>`, {
    push: async (b) => { busy(b, true, 'Activando…'); try { await enablePush(); toast('Recordatorios activados'); routes.instalar(); } catch (e) { busy(b, false, 'Activar recordatorios'); $('#err').textContent = e.message; } },
    done: () => { localStorage.setItem('r21_setup', '1'); go('/inicio'); }
  }, { full: true });
};

// ---------- Inicio ----------
routes.inicio = () => {
  const ch = S.challenge, p = S.profile, day = challengeDay(), items = dailyItems(), done = doneSet(day);
  const nDone = items.filter(i => done.has(i.id)).length, st = streak(day);
  const evI = S.evidence.filter(e => e.phase === 'inicial');
  const evOk = KINDS.every(([k]) => evI.some(e => e.kind === k)) && evI.some(e => e.kind === 'bascula' && e.weight_kg) && evI.some(e => e.kind === 'cintura');
  const status = S.enrollment?.status;
  const pre = day < 1, post = day > (ch?.days || 21);
  render(`
    <div class="row" style="justify-content:space-between"><div class="brand">celion <i>Life</i></div>
      <a class="icon-btn" href="#/instalar" aria-label="Recordatorios">${I.bell}</a></div>
    ${!evOk ? `<a class="card or" href="#/evidencia/inicial" style="display:block;text-decoration:none;color:inherit"><b>Te falta tu evidencia inicial</b><p class="sm" style="color:var(--or3);margin-top:4px">Sin ella no cuentan tus resultados. Toma tus fotos, peso y cintura →</p></a>` : ''}
    ${status === 'rejected' ? `<div class="card" style="border:1px solid var(--bad)"><b>Tu evidencia necesita corrección</b><p class="sm mut">Revisa tus fotos y vuelve a tomarlas.</p></div>` : ''}
    <div class="card or">
      <div class="row" style="justify-content:space-between"><span class="xs" style="font-weight:600;letter-spacing:1px;color:var(--or)">RETO CELION 21 DÍAS</span>
      ${status === 'in_review' ? '<span class="pill warn">Evidencia en revisión</span>' : status === 'active' ? '<span class="pill ok">Evidencia aprobada</span>' : ''}</div>
      ${pre ? `<div class="big" style="margin-top:10px">Faltan ${1 - day} ${1 - day === 1 ? 'día' : 'días'}</div><p class="sm mut" style="margin-top:6px">Arrancamos el ${esc(fmtDate(ch.start_date))}. Ten listos tus productos.</p>`
      : post ? `<div class="big" style="margin-top:10px">¡Terminaste!</div><p class="sm mut" style="margin-top:6px">Sube tu evidencia final para participar por los premios.</p><a class="btn" style="margin-top:12px" href="#/evidencia/final">Subir evidencia final</a>`
      : `<div class="row" style="align-items:baseline;gap:6px;margin-top:8px"><span class="big">Día ${day}</span><span class="mut">/${ch.days}</span></div>
        <div style="display:flex;gap:3px;margin-top:12px">${Array.from({ length: ch.days }, (_, i) => `<div style="flex:1;height:6px;border-radius:3px;background:${i + 1 < day ? 'var(--or)' : i + 1 === day ? 'var(--or3)' : '#333'}"></div>`).join('')}</div>
        <div class="row" style="justify-content:space-between;margin-top:14px"><span class="sm mut">Hoy: <b style="color:var(--tx)">${nDone} de ${items.length}</b></span><a class="btn sm" href="#/hoy">Continuar →</a></div>`}
    </div>
    ${!pre ? `<a class="card hot row" href="#/hoy" style="text-decoration:none;gap:14px">
      <span style="width:44px;height:44px;display:flex;color:#fff">${I.flame.replace('class="ic"', 'style="width:44px;height:44px;fill:#fff;stroke:none"')}</span>
      <div class="grow"><div style="font-size:28px;font-weight:700;line-height:1">${st} ${st === 1 ? 'día' : 'días'} de racha</div>
      <div class="sm" style="margin-top:4px;color:#fff3ec">${post ? 'Reto terminado' : nDone === items.length ? '¡Día completo! Sigue así mañana.' : `Te faltan ${items.length - nDone} para sumar el día ${day}`}</div></div></a>` : ''}
    <h2>Tu reto</h2>
    <div class="grid2">
      <a class="card" href="#/comida" style="margin:0;text-decoration:none;color:inherit"><span style="color:var(--or)">${I.cam}</span><b class="sm" style="display:block;margin-top:8px">FOTO DE COMIDA</b><span class="xs mut">Calorías con IA</span></a>
      <a class="card" href="#/progreso" style="margin:0;text-decoration:none;color:inherit"><span style="color:var(--or)">${I.star}</span><b class="sm" style="display:block;margin-top:8px">MI PROGRESO</b><span class="xs mut">Constancia ${constancy(day)}%</span></a>
      <a class="card" href="#/invitar" style="margin:0;text-decoration:none;color:inherit;background:var(--ortint);border:1px solid #5a2c18"><span style="color:var(--or)">${I.star}</span><b class="sm" style="display:block;margin-top:8px">INVITA AL RETO</b><span class="xs" style="color:var(--or3)">Conviértete en Coach R21</span></a>
      <a class="card" href="#/progreso" style="margin:0;text-decoration:none;color:inherit"><span style="color:var(--or)">${I.box}</span><b class="sm" style="display:block;margin-top:8px">MIS PRODUCTOS</b><span class="xs mut">${day >= 12 ? 'Revisa si necesitas reponer' : 'Tu protocolo'}</span></a>
    </div>
    ${isAdmin() ? '<a class="btn ghost" style="margin-top:16px" href="#/admin">Panel de administración</a>' : ''}`, {}, { tab: 'inicio' });
};

// ---------- Hoy (checklist) ----------
routes.hoy = () => {
  const ch = S.challenge, day = challengeDay();
  const items = dailyItems(); const draw = () => {
    const done = doneSet(day), n = items.filter(i => done.has(i.id)).length, st = streak(day);
    const wk0 = Math.max(1, day - ((day - 1) % 7));
    const wk = Array.from({ length: 7 }, (_, i) => wk0 + i).filter(d => d <= ch.days);
    render(`
      <div class="row" style="justify-content:space-between;align-items:flex-end"><div><h1 style="margin:0">${day < 1 ? 'Tu día en el reto' : day > ch.days ? 'Reto terminado' : `Día ${day} de ${ch.days}`}</h1><p class="sm mut">${day < 1 ? 'Así se verá tu checklist cada día.' : 'Un día a la vez.'}</p></div>
      <div class="c"><b style="font-size:20px">${n}/${items.length}</b><p class="xs mut">hoy</p></div></div>
      <div class="card hot">
        <div class="row" style="gap:14px"><span style="width:56px;height:56px;border-radius:50%;background:#ffffff26;display:flex;align-items:center;justify-content:center">${I.flame.replace('class="ic"', 'style="width:34px;height:34px;fill:#fff;stroke:none"')}</span>
        <div class="grow"><div style="font-size:32px;font-weight:700;line-height:1">${st} ${st === 1 ? 'día' : 'días'}</div><div class="sm" style="color:#fff3ec;margin-top:4px">de racha</div></div></div>
        ${day >= 1 ? `<div class="wk">${wk.map(d => { const c = d < day ? (doneSet(d).size && items.every(i => doneSet(d).has(i.id))) : false; return `<div><b style="background:${d === day ? '#ffffff40' : c ? '#fff' : '#ffffff1f'};color:${c ? 'var(--or)' : '#fff'}">${d === day ? 'HOY' : c ? '✓' : d < day ? '·' : ''}</b><span class="xs" style="color:#fff3ec">D${d}</span></div>`; }).join('')}</div>` : ''}
        <p class="xs" style="margin-top:10px;color:#fff3ec">${n === items.length ? '¡Día completo! Tu racha suma.' : 'Completa todo antes de las 23:59 para sumar a tu racha.'}</p>
      </div>
      <h2>Tu día <span class="xs mut" style="text-transform:none;letter-spacing:0;font-weight:400">· toca para marcar</span></h2>
      <div class="list">${items.map(i => { const on = done.has(i.id); return `
        <div class="li ${on ? 'done' : ''}">
          <button class="check ${on ? 'on' : ''}" data-act="tog" data-i="${i.id}" ${day < 1 || day > ch.days ? 'disabled' : ''} aria-label="Marcar ${esc(i.t)}">${on ? I.check : ''}</button>
          <div class="grow" data-act="tog" data-i="${i.id}"><div class="t" style="font-weight:500">${esc(i.t)}</div><div class="xs mut">${i.pilar}</div></div>
          <span class="pill ${on ? '' : 'or'}">${on ? '✓' : i.time}</span></div>`; }).join('')}</div>`, {
      tog: async (t) => {
        if (day < 1 || day > ch.days) return toast(day < 1 ? 'El reto aún no empieza' : 'El reto ya terminó');
        const it = items.find(x => x.id === t.dataset.i);
        if (it.photo && !done.has(it.id)) return go('/comida');
        if (it.share && !done.has(it.id)) return go('/comunidad/nuevo');
        try { await toggleCheck(it.id, !done.has(it.id), day); if (items.every(x => doneSet(day).has(x.id))) toast('¡Día completo! +1 a tu racha'); draw(); } catch (e) { toast(e.message); }
      }
    }, { tab: 'hoy' });
  };
  draw();
};

// ---------- Comida con IA ----------
routes.comida = async () => {
  const p = S.profile, ch = S.challenge, day = challengeDay();
  const { data: meals } = await sb.from('meals').select('*').eq('user_id', p.id).eq('challenge_id', ch.id).eq('day', day).order('created_at');
  const total = (meals || []).reduce((a, m) => a + Math.round(((m.kcal_low || 0) + (m.kcal_high || 0)) / 2), 0);
  let res = null, blob = null, path = null;
  const draw = () => render(`
    ${topbar('#/hoy')}
    <h1>Foto de tu comida</h1>
    <p class="mut sm">La IA estima las calorías (aproximadas) y revisa si tu plato está bien armado.</p>
    ${res ? `
      <div class="post">${blob ? `<img src="${URL.createObjectURL(blob)}" alt="Tu comida">` : ''}
        <div style="padding:14px">
          <b style="font-size:17px">${esc(res.dish || 'Tu comida')}</b>
          ${res.kcal_low ? `<p style="margin-top:6px"><span style="font-size:26px;font-weight:700">${res.kcal_low}–${res.kcal_high}</span> <span class="mut">kcal aprox.</span></p>
          <div class="grid3" style="margin-top:10px"><div><p class="xs mut">Proteína</p><b>${res.protein_g ?? '–'} g</b></div><div><p class="xs mut">Carbohidratos</p><b>${res.carbs_g ?? '–'} g</b></div><div><p class="xs mut">Grasas</p><b>${res.fat_g ?? '–'} g</b></div></div>` : '<p class="sm mut" style="margin-top:6px">No pudimos analizar la foto, pero sí cuenta para tu checklist.</p>'}
          ${res.feedback ? `<div class="card" style="background:${res.plate_ok ? 'var(--oktint)' : '#2a220f'};margin-top:12px"><b class="sm" style="color:${res.plate_ok ? '#7fe0a0' : 'var(--warn)'}">${res.plate_ok ? 'Método del plato: muy bien' : 'Método del plato: se puede mejorar'}</b><p class="sm" style="margin-top:4px">${esc(res.feedback)}</p></div>` : ''}
        </div></div>
      <label class="f"><span>Comentario para la comunidad (opcional)</span><input id="cap" placeholder="Ej. Día ${day}, me encantó esta receta"></label>
      <label class="opt"><input type="checkbox" id="share" checked style="width:22px;height:22px;flex-shrink:0"><div class="grow"><b class="sm">Compartir en la comunidad</b><p class="xs" style="color:var(--or2)">Cuenta para tu racha de hoy</p></div></label>
      <div class="bottom"><button class="btn" data-act="save">Guardar comida</button></div>`
    : `<button class="btn" style="margin-top:16px;min-height:64px;font-size:18px" data-act="snap">${I.cam} Tomar foto de mi comida</button>
      <div class="card"><div class="row" style="justify-content:space-between"><b>Hoy</b><span class="mut sm">${meals?.length || 0} comidas · ~${total} kcal</span></div>
      ${(meals || []).map(m => `<div class="li"><div class="grow"><b class="sm">${esc(m.dish || 'Comida')}</b><p class="xs mut">${m.kcal_low ? `${m.kcal_low}–${m.kcal_high} kcal` : 'sin análisis'}</p></div>${m.plate_ok ? '<span class="pill ok">Plato OK</span>' : ''}</div>`).join('') || '<p class="sm mut" style="margin-top:8px">Aún no registras comidas hoy.</p>'}</div>`}`, {
    snap: async (b) => {
      blob = await pickPhoto(); if (!blob) return;
      busy(b, true, 'Analizando con IA…');
      path = `${p.id}/meals/${Date.now()}.jpg`;
      try { await upload('comunidad', path, blob); } catch (e) { busy(b, false, 'Tomar foto de mi comida'); return toast('No se pudo subir: ' + e.message); }
      try { res = await callAI('meal', 'comunidad', path); } catch (e) { console.warn(e); res = {}; }
      draw();
    },
    save: async (b) => {
      busy(b, true, 'Guardando…');
      const row = { user_id: p.id, challenge_id: ch.id, day, image_path: path, dish: res.dish || null, kcal_low: res.kcal_low || null, kcal_high: res.kcal_high || null, protein_g: res.protein_g ?? null, carbs_g: res.carbs_g ?? null, fat_g: res.fat_g ?? null, plate_ok: res.plate_ok ?? null, feedback: res.feedback || null };
      const { error } = await sb.from('meals').insert(row);
      if (error) { busy(b, false, 'Guardar comida'); return toast(error.message); }
      if (day >= 1 && day <= ch.days) await toggleCheck('comida', true, day).catch(() => { });
      if ($('#share').checked) {
        const cap = $('#cap').value.trim();
        const body = [cap, res.dish ? `${res.dish}${res.kcal_low ? ` · ${res.kcal_low}–${res.kcal_high} kcal aprox.` : ''}` : ''].filter(Boolean).join('\n');
        await sb.from('posts').insert({ user_id: p.id, challenge_id: ch.id, kind: 'meal', body, image_path: path, day });
        if (day >= 1 && day <= ch.days) await toggleCheck('compartir', true, day).catch(() => { });
      }
      toast('Comida guardada'); go('/hoy');
    }
  }, { full: true });
  draw();
};

// ---------- Comunidad ----------
routes.comunidad = async (mode) => {
  const p = S.profile, ch = S.challenge, day = challengeDay();
  let filter = 'todo', newBlob = null;
  const load = async () => {
    let q = sb.from('posts').select('*').eq('challenge_id', ch.id).order('created_at', { ascending: false }).limit(60);
    if (filter === 'mias') q = q.eq('user_id', p.id);
    const { data: posts } = await q;
    const ids = (posts || []).map(x => x.id), uids = [...new Set((posts || []).map(x => x.user_id))];
    const [{ data: people }, { data: reacts }, { data: comms }] = await Promise.all([
      uids.length ? sb.from('public_profiles').select('id,full_name').in('id', uids) : { data: [] },
      ids.length ? sb.from('reactions').select('*').in('post_id', ids) : { data: [] },
      ids.length ? sb.from('comments').select('*').in('post_id', ids).order('created_at') : { data: [] }
    ]);
    const names = Object.fromEntries((people || []).map(x => [x.id, x.full_name]));
    const urls = await signed('comunidad', (posts || []).filter(x => x.image_path).map(x => x.image_path));
    return { posts: posts || [], names, reacts: reacts || [], comms: comms || [], urls };
  };
  let D = await load(); let openC = null;
  const draw = () => render(`
    <div class="row" style="justify-content:space-between"><div><h1 style="margin:0">Comunidad</h1><p class="sm mut">Reto Celion R21</p></div></div>
    <div class="chips">${[['todo', 'Todo el reto'], ['mias', 'Mis publicaciones']].map(([k, l]) => `<button class="chip ${filter === k ? 'on' : ''}" data-act="f" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="card">
      <textarea id="txt" placeholder="¿Cómo va tu día ${day >= 1 ? day : ''}? Comparte tu avance">${''}</textarea>
      <div class="row" style="margin-top:10px;justify-content:space-between"><button class="btn sm dark" data-act="pic">${I.cam} ${newBlob ? 'Foto lista ✓' : 'Agregar foto'}</button><button class="btn sm" data-act="post">Publicar</button></div>
      <p class="xs mut" style="margin-top:8px">Publicar cuenta para tu racha. Tus fotos de cuerpo nunca se publican solas.</p>
    </div>
    ${D.posts.map(x => { const mine = D.reacts.some(r => r.post_id === x.id && r.user_id === p.id); const nr = D.reacts.filter(r => r.post_id === x.id).length; const cs = D.comms.filter(c => c.post_id === x.id); return `
      <div class="post">
        <div class="row" style="padding:12px 14px"><div class="av">${esc(initials(D.names[x.user_id]))}</div><div class="grow"><b class="sm">${esc(D.names[x.user_id] || 'Participante')}</b><p class="xs mut">${x.day ? 'Día ' + x.day + ' · ' : ''}${new Date(x.created_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p></div>
        ${x.kind === 'meal' ? '<span class="pill or">Comida</span>' : x.kind === 'logro' ? '<span class="pill ok">Logro</span>' : ''}
        ${x.user_id === p.id || isAdmin() ? `<button class="btn sm dark" data-act="del" data-id="${x.id}" style="min-height:32px">${isAdmin() && x.user_id !== p.id ? 'Ocultar' : 'Borrar'}</button>` : ''}</div>
        ${x.image_path && D.urls[x.image_path] ? `<img loading="lazy" src="${D.urls[x.image_path]}" alt="">` : ''}
        <div style="padding:10px 14px 12px">${x.body ? `<p class="sm" style="white-space:pre-line">${esc(x.body)}</p>` : ''}
          <div class="row" style="margin-top:10px;gap:18px"><button class="btn sm dark" style="min-height:34px;color:${mine ? 'var(--or)' : ''}" data-act="re" data-id="${x.id}">${I.heart} ${nr}</button>
          <button class="btn sm dark" style="min-height:34px" data-act="cm" data-id="${x.id}">Comentarios ${cs.length}</button></div>
          ${openC === x.id ? `<div style="margin-top:10px">${cs.map(c => `<p class="sm" style="margin-top:6px"><b>${esc(D.names[c.user_id] || 'Participante')}</b> ${esc(c.body)}</p>`).join('')}
            <div class="row" style="margin-top:8px"><input id="c-${x.id}" placeholder="Escribe un comentario"><button class="btn sm" data-act="send" data-id="${x.id}">Enviar</button></div></div>` : ''}
        </div></div>`; }).join('') || '<p class="mut c" style="margin-top:30px">Sé la primera persona en compartir.</p>'}`, {
    f: async (t) => { filter = t.dataset.v; D = await load(); draw(); },
    pic: async () => { newBlob = await pickPhoto(); draw(); },
    post: async (b) => {
      const body = $('#txt').value.trim(); if (!body && !newBlob) return toast('Escribe algo o agrega una foto');
      busy(b, true, 'Publicando…');
      let image_path = null;
      try { if (newBlob) image_path = await upload('comunidad', `${p.id}/posts/${Date.now()}.jpg`, newBlob); } catch (e) { busy(b, false, 'Publicar'); return toast(e.message); }
      const { error } = await sb.from('posts').insert({ user_id: p.id, challenge_id: ch.id, body, image_path, day: day >= 1 ? day : null });
      if (error) { busy(b, false, 'Publicar'); return toast(error.message); }
      if (day >= 1 && day <= ch.days) await toggleCheck('compartir', true, day).catch(() => { });
      newBlob = null; toast('Publicado · cuenta para tu racha'); D = await load(); draw();
    },
    re: async (t) => { const id = t.dataset.id; const mine = D.reacts.some(r => r.post_id === id && r.user_id === p.id); if (mine) await sb.from('reactions').delete().match({ post_id: id, user_id: p.id }); else await sb.from('reactions').insert({ post_id: id, user_id: p.id }); D = await load(); draw(); },
    cm: (t) => { openC = openC === t.dataset.id ? null : t.dataset.id; draw(); },
    send: async (t) => { const id = t.dataset.id; const v = $('#c-' + id).value.trim(); if (!v) return; await sb.from('comments').insert({ post_id: id, user_id: p.id, body: v }); D = await load(); draw(); },
    del: async (t) => { const x = D.posts.find(y => y.id === t.dataset.id); if (!confirm(x.user_id === p.id ? '¿Borrar tu publicación?' : '¿Ocultar esta publicación?')) return; if (x.user_id === p.id) await sb.from('posts').delete().eq('id', x.id); else await sb.from('posts').update({ hidden: true }).eq('id', x.id); D = await load(); draw(); }
  }, { tab: 'comunidad' });
  draw();
  if (mode === 'nuevo') setTimeout(() => $('#txt')?.focus(), 300);
};

// ---------- Progreso, puntaje y reposición ----------
routes.progreso = async () => {
  const p = S.profile, ch = S.challenge, day = challengeDay();
  const ev = (ph, k) => S.evidence.find(e => e.phase === ph && e.kind === k);
  const w0 = ev('inicial', 'bascula')?.weight_kg, w1 = ev('final', 'bascula')?.weight_kg, c0 = ev('inicial', 'cintura')?.waist_cm, c1 = ev('final', 'cintura')?.waist_cm;
  let sponsor = null; try { const { data } = await sb.rpc('my_sponsor'); sponsor = data?.[0] || null; } catch { }
  const prods = [...userProducts()];
  const reorder = day >= 12;
  const msg = `Hola ${sponsor?.full_name?.split(' ')[0] || ''}, voy en el día ${Math.max(day, 1)} del Reto R21 y necesito reponer mis productos Celion. ¿Me ayudas con mi pedido?`;
  render(`
    <h1>Mi progreso</h1>
    <div class="grid3" style="margin-top:12px">
      <div class="card" style="margin:0"><p class="xs mut">Racha</p><b style="font-size:22px;color:var(--or2)">${streak(day)} d</b></div>
      <div class="card" style="margin:0"><p class="xs mut">Constancia</p><b style="font-size:22px">${constancy(day)}%</b></div>
      <div class="card" style="margin:0"><p class="xs mut">Días completos</p><b style="font-size:22px">${Array.from({ length: Math.max(0, Math.min(day, ch.days)) }, (_, i) => i + 1).filter(d => dailyItems().every(i => doneSet(d).has(i.id))).length}</b></div>
    </div>
    <h2>Tu punto de partida</h2>
    <div class="grid2"><div class="card" style="margin:0"><p class="xs mut">Peso inicial</p><b style="font-size:20px">${w0 ? w0 + ' kg' : '—'}</b>${w1 ? `<p class="sm" style="color:var(--ok)">Final ${w1} kg (${(w1 - w0).toFixed(1)})</p>` : ''}</div>
    <div class="card" style="margin:0"><p class="xs mut">Cintura inicial</p><b style="font-size:20px">${c0 ? c0 + ' cm' : '—'}</b>${c1 ? `<p class="sm" style="color:var(--ok)">Final ${c1} cm (${(c1 - c0).toFixed(1)})</p>` : ''}</div></div>
    <div class="card"><b>Cómo se gana · 100 puntos</b>
      <div class="list" style="padding:0;margin-top:6px;background:none">${[['% de peso perdido', 40], ['Kilos perdidos', 20], ['Cintura reducida', 10], ['Constancia (la mide la app)', 10], ['Transformación en fotos (jurado)', 20]].map(x => `<div class="li"><span class="grow sm">${x[0]}</span><b class="sm">${x[1]} pts</b></div>`).join('')}</div>
      <p class="xs mut" style="margin-top:8px">Tu peso, medidas y puntaje son privados: solo los ven tú y el comité del reto.</p></div>
    ${day > ch.days ? '<a class="btn" style="margin-top:12px" href="#/evidencia/final">Subir evidencia final</a>' : ''}
    <h2>Mis productos</h2>
    <div class="card ${reorder ? 'or' : ''}">
      <p class="sm">${esc(prods.join(' · ') || (p.protocol === 'actual' ? 'Tu protocolo actual' : 'Sin productos registrados'))}</p>
      ${reorder ? `<p class="sm" style="margin-top:8px;color:var(--or3)">Vas en la recta final: asegúrate de tener producto hasta el día 21.</p>` : '<p class="xs mut" style="margin-top:6px">A partir del día 12 te avisamos para reponer a tiempo.</p>'}
      ${p.member_type === 'socio'
      ? `<a class="btn" style="margin-top:12px" href="${esc(p.office_url || STORE_URL)}" target="_blank" rel="noopener">Pedir en mi oficina virtual</a>${p.office_url ? '' : '<p class="xs mut" style="margin-top:6px">Agrega el link de tu oficina virtual en tu Perfil.</p>'}`
      : sponsor?.whatsapp ? `<a class="btn" style="margin-top:12px" href="${waLink(sponsor.whatsapp, msg)}" target="_blank" rel="noopener">Pedir a ${esc(sponsor.full_name.split(' ')[0])} por WhatsApp</a>` : `<a class="btn" style="margin-top:12px" href="${STORE_URL}" target="_blank" rel="noopener">Ver productos</a>`}
    </div>`, {}, { tab: 'progreso' });
};

// ---------- Invitar y Coach R21 ----------
routes.invitar = async () => {
  const p = S.profile, ch = S.challenge, day = challengeDay();
  const link = APP_URL + '?ref=' + encodeURIComponent(p.ref_code);
  const { data: kids } = await sb.from('profiles').select('id,full_name,whatsapp').eq('sponsor_id', p.id);
  const ids = (kids || []).map(k => k.id);
  const [{ data: ens }, { data: cks }] = await Promise.all([
    ids.length ? sb.from('enrollments').select('*').in('user_id', ids).eq('challenge_id', ch.id) : { data: [] },
    ids.length ? sb.from('checkins').select('user_id,day').in('user_id', ids).eq('challenge_id', ch.id) : { data: [] }
  ]);
  const st = (id) => (ens || []).find(e => e.user_id === id)?.status;
  const active = (kids || []).filter(k => ['active', 'in_review', 'finished'].includes(st(k.id)));
  const isCoach = active.length >= 3;
  const cnt = (id, d) => (cks || []).filter(c => c.user_id === id && c.day === d).length;
  const yday = day - 1;
  const need = active.filter(k => yday >= 1 && cnt(k.id, yday) < 5);
  const pastDays = Math.max(0, Math.min(day - 1, ch.days));
  const groupConst = active.length && pastDays ? Math.round(active.reduce((a, k) => a + Array.from({ length: pastDays }, (_, i) => cnt(k.id, i + 1) >= 5 ? 1 : 0).reduce((x, y) => x + y, 0) / pastDays, 0) / active.length * 100) : 0;
  const text = `Te invito al Reto Celion 21 Días. Arranca el ${fmtDate(ch.start_date)}. Inscríbete aquí: ${link}`;
  render(`
    ${topbar('#/inicio')}
    <div class="card or">
      <div class="row" style="gap:8px;color:var(--or)">${I.star}<span class="xs" style="font-weight:600;letter-spacing:1px">${isCoach ? 'ERES COACH R21' : 'CONVIÉRTETE EN COACH R21'}</span></div>
      <h1 style="font-size:22px">${isCoach ? 'Tu grupo en el reto' : 'Con 3 invitados activos desbloqueas tu panel de coach'}</h1>
      <div class="grid3" style="margin-top:12px">${[0, 1, 2].map(i => `<div style="height:52px;border-radius:12px;display:flex;align-items:center;justify-content:center;${i < active.length ? 'background:var(--or)' : 'border:2px dashed var(--or)'}">${i < active.length ? I.check.replace('<svg', '<svg style="width:22px;height:22px;stroke:#fff;stroke-width:3;fill:none"') : `<b style="color:var(--or2)">${i + 1}</b>`}</div>`).join('')}</div>
      <p class="sm" style="margin-top:10px;color:var(--or3)">${active.length} activos · ${(kids || []).length} invitados en total</p>
    </div>
    <div class="card"><p class="xs mut">Tu link del reto</p><p style="font-weight:600;color:var(--or2);word-break:break-all;margin-top:4px">${esc(link)}</p>
      <div class="grid2" style="margin-top:10px"><a class="btn sm" style="width:100%" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a><button class="btn sm dark" style="width:100%" data-act="copy">Copiar link</button></div></div>
    ${isCoach ? `
      <div class="grid3" style="margin-top:12px"><div class="card" style="margin:0"><p class="xs mut">Activos</p><b style="font-size:20px">${active.length}</b></div>
      <div class="card" style="margin:0"><p class="xs mut">Constancia</p><b style="font-size:20px">${groupConst}%</b></div>
      <div class="card" style="margin:0"><p class="xs mut">Puntaje coach</p><b style="font-size:20px;color:var(--or2)">${Math.round(groupConst * 0.6)}</b></div></div>
      <h2>Necesitan tu apoyo hoy</h2>
      <div class="list">${need.map(k => `<div class="li"><div class="av" style="background:#3a1414;color:var(--bad)">${esc(initials(k.full_name))}</div><div class="grow"><b class="sm">${esc(k.full_name)}</b><p class="xs" style="color:var(--bad)">Ayer no completó su día</p></div>
        <a class="btn sm" href="${waLink(k.whatsapp, `¡Hola ${k.full_name.split(' ')[0]}! Vamos con todo en el día ${day} del Reto R21. Tú puedes 💪`)}" target="_blank" rel="noopener">Mandar ánimo</a></div>`).join('') || '<p class="sm mut" style="padding:12px 0">Todo tu grupo cumplió ayer.</p>'}</div>
      <p class="xs mut" style="margin-top:8px">Puntaje de coach: 60 por constancia del grupo + 20 por los que terminan + 20 si alguien de tu grupo gana o queda finalista.</p>` : ''}
    <h2>Tus invitados</h2>
    <div class="list">${(kids || []).map(k => { const s = st(k.id); const tag = s === 'active' ? ['Activo', 'ok'] : s === 'in_review' ? ['En revisión', 'ok'] : s === 'pending_evidence' ? ['Le falta evidencia', 'warn'] : s ? [s, ''] : ['Solo se registró', '']; return `<div class="li"><div class="av">${esc(initials(k.full_name))}</div><div class="grow sm">${esc(k.full_name)}</div><span class="pill ${tag[1]}">${tag[0]}</span></div>`; }).join('') || '<p class="sm mut" style="padding:12px 0">Aún no tienes invitados. Comparte tu link.</p>'}</div>`, {
    copy: async () => { try { await navigator.clipboard.writeText(link); toast('Link copiado'); } catch { prompt('Copia tu link:', link); } }
  }, { full: true });
};

// ---------- Perfil ----------
routes.perfil = () => {
  const p = S.profile;
  render(`
    <div class="row"><div class="av" style="width:56px;height:56px;font-size:18px">${esc(initials(p.full_name))}</div><div><h1 style="margin:0;font-size:22px">${esc(p.full_name)}</h1><p class="sm mut">${p.member_type === 'socio' ? 'Socio Celion' : 'Cliente'} · ${esc(p.email || '')}</p></div></div>
    <label class="f"><span>Nombre</span><input id="n" value="${esc(p.full_name)}"></label>
    <label class="f"><span>WhatsApp</span><input id="w" type="tel" value="${esc(p.whatsapp)}"></label>
    ${p.member_type === 'socio' ? `<label class="f"><span>Link de tu oficina virtual o tienda</span><input id="o" type="url" value="${esc(p.office_url || '')}" placeholder="https://…"></label>` : ''}
    <label class="f"><span>Hora en que despiertas (para tus recordatorios)</span><input id="wk" type="time" value="${esc((p.wake_time || '06:30').slice(0, 5))}"></label>
    <button class="btn" style="margin-top:14px" data-act="save">Guardar</button>
    <div class="list" style="margin-top:18px">
      <a class="li" href="#/instalar" style="text-decoration:none;color:inherit"><span class="grow">Recordatorios y app en pantalla de inicio</span><span class="mut">›</span></a>
      <a class="li" href="#/inscripcion/1" style="text-decoration:none;color:inherit"><span class="grow">Cambiar productos y plan</span><span class="mut">›</span></a>
      <a class="li" href="#/evidencia/inicial" style="text-decoration:none;color:inherit"><span class="grow">Mi evidencia inicial</span><span class="mut">›</span></a>
      <a class="li" href="#/invitar" style="text-decoration:none;color:inherit"><span class="grow">Invitar · Coach R21</span><span class="mut">›</span></a>
      ${isAdmin() ? '<a class="li" href="#/admin" style="text-decoration:none;color:var(--or2)"><span class="grow">Panel de administración</span><span>›</span></a>' : ''}
    </div>
    <button class="btn ghost" style="margin-top:18px" data-act="out">Cerrar sesión</button>`, {
    save: async (b) => {
      busy(b, true, 'Guardando…');
      const upd = { full_name: $('#n').value.trim(), whatsapp: $('#w').value.trim(), wake_time: $('#wk').value || '06:30' };
      if ($('#o')) upd.office_url = $('#o').value.trim() || null;
      const { error } = await sb.from('profiles').update(upd).eq('id', p.id);
      busy(b, false, 'Guardar'); if (error) return toast(error.message); Object.assign(p, upd); toast('Guardado');
    },
    out: async () => { await sb.auth.signOut(); S.session = null; S.profile = null; S.enrollment = null; go('/bienvenida'); }
  }, { tab: 'perfil' });
};

// ---------- Admin ----------
routes.admin = async (sec) => {
  if (!isAdmin()) return go('/inicio');
  const m = await import('./admin.js');
  return m.adminScreen({ render, sec });
};

// ---------- Arranque ----------
(async function boot() {
  const qs = new URLSearchParams(location.search);
  const ref = qs.get('ref');
  if (ref) { localStorage.setItem('r21_ref', ref.toLowerCase()); history.replaceState(null, '', location.pathname + (location.hash || '#/bienvenida')); }
  S.ref = localStorage.getItem('r21_ref');
  if (S.ref) { try { const { data } = await sb.rpc('inviter_name', { code: S.ref }); S.inviter = data || null; } catch { } }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  await loadAll();
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { S.session = null; } });
  route();
})();
