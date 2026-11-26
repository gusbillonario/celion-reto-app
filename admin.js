// Panel de administradores: participantes, revisión de evidencia, abandono por día, ranking y exportar.
import { sb, S, $, esc, initials, toast, go, challengeDay, signed } from './lib.js';

const pct = (a, b) => (a && b ? Math.round((a - b) / a * 1000) / 10 : null);

export async function adminScreen({ render, sec = 'resumen' }) {
  const ch = S.challenge, day = challengeDay();
  const [{ data: parts }, { data: ev }, { data: cks }] = await Promise.all([
    sb.from('admin_participants').select('*').eq('challenge_id', ch.id),
    sb.from('evidence').select('*').eq('challenge_id', ch.id),
    sb.from('checkins').select('user_id,day').eq('challenge_id', ch.id)
  ]);
  const P = parts || [], E = ev || [], C = cks || [];
  const name = Object.fromEntries(P.map(p => [p.id, p.full_name]));
  const tabsH = `<div class="chips">${[['resumen', 'Resumen'], ['evidencia', 'Evidencia'], ['participantes', 'Participantes'], ['ranking', 'Ranking']].map(([k, l]) => `<a class="chip ${sec === k ? 'on' : ''}" href="#/admin/${k}" style="text-decoration:none">${l}</a>`).join('')}</div>`;
  const head = `<div class="row" style="justify-content:space-between"><div><h1 style="margin:0">Admin</h1><p class="sm mut">${esc(ch.name)} · ${day < 1 ? 'arranca en ' + (1 - day) + ' días' : 'día ' + Math.min(day, ch.days) + ' de ' + ch.days}</p></div><a class="btn sm dark" href="#/inicio">Salir</a></div>${tabsH}`;

  if (sec === 'resumen') {
    const by = (s) => P.filter(p => p.status === s).length;
    const lastDay = Math.max(0, Math.min(day, ch.days));
    const perDay = Array.from({ length: Math.max(lastDay, 1) }, (_, i) => new Set(C.filter(c => c.day === i + 1 && C.filter(x => x.user_id === c.user_id && x.day === i + 1).length >= 5).map(c => c.user_id)).size);
    const mx = Math.max(1, ...perDay, P.length);
    const pend = E.filter(e => e.review_status === 'pending' && e.image_path).length;
    return render(`${head}
      <div class="grid2" style="margin-top:12px">
        ${[['Inscritos', P.length + ' / ' + ch.max_participants], ['Les falta evidencia', by('pending_evidence')], ['Evidencia por revisar', pend], ['Aprobados', by('active')], ['Terminaron', by('finished')], ['Activos ayer', lastDay > 1 ? perDay[lastDay - 2] : '—']].map(k => `<div class="card" style="margin:0"><p class="xs mut">${k[0]}</p><b style="font-size:24px">${k[1]}</b></div>`).join('')}
      </div>
      <h2>Socios que completan su día</h2>
      <div class="card"><div style="display:flex;align-items:flex-end;gap:4px;height:150px">${perDay.map((v, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px"><span class="xs mut">${v}</span><div style="width:100%;height:${Math.round(v / mx * 110)}px;background:var(--or);border-radius:4px 4px 0 0"></div><span class="xs mut">${i + 1}</span></div>`).join('')}</div>
      <p class="xs mut" style="margin-top:8px">Día completo = 5 o más actividades marcadas. Una caída fuerte indica el día en que más gente abandona.</p></div>`, {}, { full: true });
  }

  if (sec === 'evidencia') {
    let filter = 'pending';
    const urls = await signed('evidencia', E.filter(e => e.image_path).map(e => e.image_path));
    const draw = () => {
      const users = [...new Set(E.filter(e => filter === 'all' || e.review_status === filter).map(e => e.user_id))];
      render(`${head}
        <div class="chips">${[['pending', 'Por revisar'], ['flagged', 'Marcadas'], ['all', 'Todas']].map(([k, l]) => `<button class="chip ${filter === k ? 'on' : ''}" data-act="f" data-v="${k}">${l}</button>`).join('')}</div>
        ${users.map(u => { const mine = E.filter(e => e.user_id === u); return ['inicial', 'final'].filter(ph => mine.some(e => e.phase === ph)).map(ph => { const rows = mine.filter(e => e.phase === ph); const kg = rows.find(r => r.kind === 'bascula'); const cm = rows.find(r => r.kind === 'cintura'); const warn = rows.filter(r => r.ai_checks && r.ai_checks.persona === false || r.ai_checks?.noia || r.ai_checks?.cuerpo === false).length; return `
          <div class="card">
            <div class="row"><div class="av">${esc(initials(name[u]))}</div><div class="grow"><b>${esc(name[u] || u)}</b><p class="xs mut">Evidencia ${ph} · código ${esc(rows[0]?.day_code || '')}</p></div>${warn ? `<span class="pill warn">IA: revisar ${warn}</span>` : '<span class="pill ok">IA ok</span>'}</div>
            <div class="thumbs">${rows.filter(r => r.image_path).map(r => `<a href="${urls[r.image_path] || '#'}" target="_blank" class="thumb has" style="background-image:url('${urls[r.image_path] || ''}');border-color:${r.review_status === 'approved' ? 'var(--ok)' : r.review_status === 'pending' ? '#555' : 'var(--bad)'}">${r.kind}</a>`).join('')}</div>
            <p class="sm" style="margin-top:8px">Peso: <b>${kg?.weight_kg ?? '—'} kg</b>${kg?.ai_checks?.ai_read != null ? ` <span class="xs mut">(IA leyó ${kg.ai_checks.ai_read})</span>` : ''} · Cintura: <b>${cm?.waist_cm ?? '—'} cm</b></p>
            <div class="grid3" style="margin-top:10px"><button class="btn sm" data-act="rev" data-u="${u}" data-ph="${ph}" data-s="approved">Aprobar</button><button class="btn sm dark" data-act="rev" data-u="${u}" data-ph="${ph}" data-s="flagged">Marcar</button><button class="btn sm dark" data-act="rev" data-u="${u}" data-ph="${ph}" data-s="rejected">Rechazar</button></div>
          </div>`; }).join(''); }).join('') || '<p class="mut c" style="margin-top:30px">No hay evidencia en esta vista.</p>'}`, {
        f: (t) => { filter = t.dataset.v; draw(); },
        rev: async (t) => {
          const { u, ph, s } = t.dataset;
          let note = null; if (s !== 'approved') { note = prompt('Nota para el participante (opcional):') || null; }
          const { error } = await sb.from('evidence').update({ review_status: s, review_note: note }).match({ user_id: u, challenge_id: ch.id, phase: ph });
          if (error) return toast(error.message);
          if (ph === 'inicial') await sb.from('enrollments').update({ status: s === 'approved' ? 'active' : s === 'rejected' ? 'rejected' : 'in_review' }).match({ user_id: u, challenge_id: ch.id });
          E.filter(e => e.user_id === u && e.phase === ph).forEach(e => e.review_status = s);
          toast(s === 'approved' ? 'Aprobado' : 'Guardado'); draw();
        }
      }, { full: true });
    };
    return draw();
  }

  if (sec === 'participantes') {
    let q = '';
    const draw = () => {
      const rows = P.filter(p => !q || (p.full_name + ' ' + p.email + ' ' + p.whatsapp + ' ' + (p.sponsor_name || '')).toLowerCase().includes(q));
      render(`${head}
        <div class="row" style="margin-top:12px"><input id="q" placeholder="Buscar nombre, correo, WhatsApp o patrocinador" value="${esc(q)}"><button class="btn sm" data-act="csv">Excel</button></div>
        <div class="card scroll"><table class="t"><tr><th>Nombre</th><th>Tipo</th><th>Estado</th><th>Días</th><th>Peso</th><th>Patrocinador</th></tr>
        ${rows.map(p => `<tr><td><b>${esc(p.full_name)}</b><br><span class="xs mut">${esc(p.whatsapp)}</span></td><td>${p.member_type}</td><td>${p.status}</td><td>${p.days_active || 0}${p.last_day ? ` <span class="xs mut">(últ. ${p.last_day})</span>` : ''}</td><td>${p.weight_start ?? '—'}${p.weight_end ? ' → ' + p.weight_end : ''}</td><td>${esc(p.sponsor_name || '—')}</td></tr>`).join('')}</table></div>`, {
        csv: () => {
          const cols = ['full_name', 'email', 'whatsapp', 'member_type', 'country', 'goal', 'level', 'sponsor_name', 'status', 'days_active', 'last_day', 'weight_start', 'weight_end', 'waist_start', 'waist_end', 'enrolled_at'];
          const csv = [cols.join(',')].concat(P.map(p => cols.map(c => `"${String(p[c] ?? '').replace(/"/g, '""')}"`).join(','))).join('\n');
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'reto-r21-participantes.csv'; a.click();
        }
      }, { full: true });
      const i = $('#q'); i.oninput = () => { q = i.value.toLowerCase(); const pos = i.selectionStart; draw(); const j = $('#q'); j.focus(); j.setSelectionRange(pos, pos); };
    };
    return draw();
  }

  if (sec === 'ranking') {
    const days = Math.max(1, Math.min(day - 1, ch.days));
    const score = P.map(p => {
      const lost = p.weight_start && p.weight_end ? p.weight_start - p.weight_end : null;
      const pl = pct(p.weight_start, p.weight_end), wl = p.waist_start && p.waist_end ? p.waist_start - p.waist_end : null;
      const cons = Math.min(1, (p.days_active || 0) / days);
      return { ...p, lost, pl, wl, cons, auto: (pl != null ? Math.min(40, pl * 4) : 0) + (lost != null ? Math.min(20, lost * 2) : 0) + (wl != null ? Math.min(10, wl) : 0) + cons * 10 };
    }).sort((a, b) => b.auto - a.auto);
    return render(`${head}
      <p class="xs mut" style="margin-top:12px">Puntaje automático (máx. 80): % de peso (40) + kilos (20) + cintura (10) + constancia (10). El jurado suma hasta 20 por transformación en fotos. Las fórmulas son una propuesta: ajústalas con el comité.</p>
      <div class="card scroll"><table class="t"><tr><th>#</th><th>Nombre</th><th>% peso</th><th>Kg</th><th>Cintura</th><th>Const.</th><th>Pts</th></tr>
      ${score.map((p, i) => `<tr><td>${i + 1}</td><td><b>${esc(p.full_name)}</b>${i < 10 && p.pl != null ? ' <span class="pill or">Top 10</span>' : ''}</td><td>${p.pl ?? '—'}%</td><td>${p.lost != null ? p.lost.toFixed(1) : '—'}</td><td>${p.wl != null ? p.wl.toFixed(1) : '—'}</td><td>${Math.round(p.cons * 100)}%</td><td><b>${Math.round(p.auto)}</b></td></tr>`).join('')}</table></div>`, {}, { full: true });
  }
  go('/admin/resumen');
}
