// Núcleo compartido: cliente de Supabase, estado, utilidades y reglas del reto.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

export const S = {
  session: null, profile: null, challenge: null, enrollment: null,
  checkins: [], evidence: [], ref: null, inviter: null, onb: {}
};

// ---------- Utilidades ----------
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const initials = (n) => (n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();

export function toast(msg, ms = 2600) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}

export function go(route) { if (location.hash !== '#' + route) location.hash = route; else window.dispatchEvent(new HashChangeEvent('hashchange')); }

export function localDate(tz = 'America/Mexico_City', d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export function localTime(tz = 'America/Mexico_City', d = new Date()) {
  return new Intl.DateTimeFormat('es-MX', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}

// Día del reto (1..21). 0 = aún no empieza. >21 = terminó.
export function challengeDay(ch = S.challenge) {
  if (!ch) return 0;
  const today = new Date(localDate(ch.timezone) + 'T00:00:00Z');
  const start = new Date(ch.start_date + 'T00:00:00Z');
  return Math.floor((today - start) / 86400000) + 1;
}
export function fmtDate(iso) {
  return new Date(iso + 'T12:00:00Z').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}
export function daysUntil(ch = S.challenge) { return Math.max(0, 1 - challengeDay(ch)); }

// Código del día para las fotos (cambia cada día y no se puede adivinar antes)
export function dayCode(seed, date = localDate()) {
  let h = 2166136261;
  for (const c of seed + '|' + date) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const L = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  return L[h % L.length] + ((h >> 5) % 10) + '-' + String((h >> 9) % 100).padStart(2, '0');
}

// ---------- Productos y checklist ----------
export const KIT = ['Muno T', 'R3Shake', 'Cellergy Boost'];
export const EXTRA_PRODUCTS = ['SOS12', 'CBerberine+', 'Neurocell', 'Celion Power'];
export const PROTOCOLS = [
  { id: 'reto21', name: 'Protocolo Reto 21', d: 'Muno T + R3Shake + Cellergy Boost', products: KIT },
  { id: 'actual', name: 'Mi protocolo actual de Celion Life', d: 'El que ya llevas en la app', products: [] }
];

const ITEMS = [
  { id: 'boost', t: 'Cellergy Boost en ayunas', pilar: 'Productos', time: '07:00', product: 'Cellergy Boost' },
  { id: 'muno1', t: 'Muno T · taza 1', pilar: 'Productos', time: '08:00', product: 'Muno T' },
  { id: 'desayuno', t: 'Desayuno de tu plan', pilar: 'Alimentación', time: '08:30' },
  { id: 'ejercicio', t: 'Entrenamiento del día', pilar: 'Ejercicio', time: '13:00' },
  { id: 'comida', t: 'Foto de tu comida (IA)', pilar: 'Alimentación', time: '14:30', photo: true },
  { id: 'otros', t: 'Tus otros productos Celion', pilar: 'Productos', time: '15:00', other: true },
  { id: 'muno2', t: 'Muno T · taza 2', pilar: 'Productos', time: '20:00', product: 'Muno T' },
  { id: 'r3shake', t: 'R3Shake en desayuno o cena', pilar: 'Productos', time: '20:30', product: 'R3Shake' },
  { id: 'compartir', t: 'Comparte tu día en la comunidad', pilar: 'Comunidad', time: '21:00', share: true },
  { id: 'respiracion', t: 'Respiración 4-6 · 3 minutos', pilar: 'Descanso', time: '22:30' }
];

export function userProducts(p = S.profile) {
  const set = new Set(p?.products || []);
  if (p?.protocol === 'reto21') KIT.forEach(x => set.add(x));
  return set;
}
export function dailyItems(p = S.profile) {
  const prods = userProducts(p);
  const hasOther = [...prods].some(x => !KIT.includes(x)) || p?.protocol === 'actual';
  return ITEMS.filter(i => i.product ? prods.has(i.product) : i.other ? hasOther : true);
}

export function doneSet(day) {
  return new Set(S.checkins.filter(c => c.day === day).map(c => c.item));
}
export function dayComplete(day) {
  const d = doneSet(day); return dailyItems().every(i => d.has(i.id));
}
export function streak(today = challengeDay()) {
  let s = 0;
  let d = dayComplete(today) ? today : today - 1;
  for (; d >= 1; d--) { if (dayComplete(d)) s++; else break; }
  return s;
}
export function constancy(today = challengeDay()) {
  const upto = Math.min(Math.max(today - 1, 0), S.challenge?.days || 21);
  if (upto <= 0) return 0;
  let full = 0; for (let d = 1; d <= upto; d++) if (dayComplete(d)) full++;
  return Math.round(full / upto * 100);
}

export async function toggleCheck(item, on = true, day = challengeDay()) {
  const row = { user_id: S.profile.id, challenge_id: S.challenge.id, day, item };
  if (on) {
    if (S.checkins.some(c => c.day === day && c.item === item)) return;
    const { error } = await sb.from('checkins').insert(row);
    if (error && !String(error.message).includes('duplicate')) throw error;
    S.checkins.push({ ...row, done_at: new Date().toISOString() });
  } else {
    const { error } = await sb.from('checkins').delete().match(row);
    if (error) throw error;
    S.checkins = S.checkins.filter(c => !(c.day === day && c.item === item));
  }
}

// ---------- Fotos ----------
export async function compress(source, max = 1280, q = 0.75) {
  let bmp = source;
  if (source instanceof Blob) bmp = await createImageBitmap(source);
  const w = bmp.videoWidth || bmp.width, h = bmp.videoHeight || bmp.height;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return { canvas: c, blob: await new Promise(r => c.toBlob(r, 'image/jpeg', q)) };
}
export async function upload(bucket, path, blob) {
  const { error } = await sb.storage.from(bucket).upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
export async function signed(bucket, paths) {
  if (!paths.length) return {};
  const { data } = await sb.storage.from(bucket).createSignedUrls(paths, 3600);
  const out = {}; (data || []).forEach(d => { if (d.signedUrl) out[d.path] = d.signedUrl; });
  return out;
}

export async function callAI(kind, bucket, path) {
  const { data, error } = await sb.functions.invoke('ai-vision', { body: { kind, bucket, path } });
  if (error) throw error;
  return data;
}

// ---------- Carga de datos ----------
export async function loadAll() {
  const { data: { session } } = await sb.auth.getSession();
  S.session = session;
  const { data: ch } = await sb.from('challenges').select('*').eq('is_current', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
  S.challenge = ch;
  if (!session) { S.profile = null; return; }
  const uid = session.user.id;
  const [{ data: prof }, { data: en }, { data: ck }, { data: ev }] = await Promise.all([
    sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
    ch ? sb.from('enrollments').select('*').eq('user_id', uid).eq('challenge_id', ch.id).maybeSingle() : { data: null },
    ch ? sb.from('checkins').select('*').eq('user_id', uid).eq('challenge_id', ch.id) : { data: [] },
    ch ? sb.from('evidence').select('*').eq('user_id', uid).eq('challenge_id', ch.id) : { data: [] }
  ]);
  S.profile = prof; S.enrollment = en; S.checkins = ck || []; S.evidence = ev || [];
}

export const isAdmin = () => S.profile?.role === 'admin';
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const waLink = (phone, text) => 'https://wa.me/' + String(phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(text);
