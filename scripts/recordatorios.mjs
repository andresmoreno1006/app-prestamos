// Envía cada mañana una notificación a cada usuario con sus cobros del día y los atrasados.
// Lo ejecuta la tarea de GitHub ".github/workflows/recordatorios.yml".
// Necesita los secretos SUPABASE_SERVICE_ROLE_KEY y VAPID_PRIVATE_KEY.
// Los cálculos de cuotas son los mismos de index.html (función plan); si cambian allá, cambiar aquí.
import fs from 'node:fs';
import webpush from 'web-push';

const cfgTxt = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const val = k => (cfgTxt.match(new RegExp(k + ":\\s*'([^']*)'")) || [])[1];
const URL_ = val('supabaseUrl'), PUB = val('vapidPublicKey');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY, PRIV = process.env.VAPID_PRIVATE_KEY;
if (!URL_ || !PUB || !KEY || !PRIV) { console.log('Faltan datos o secretos; no se envía nada.'); process.exit(0); }
webpush.setVapidDetails('https://andresmoreno1006.github.io/app-prestamos/', PUB, PRIV);

// Las claves nuevas (sb_secret_...) van solo en "apikey"; las antiguas (JWT service_role) también en Authorization.
const H = KEY.startsWith('sb_') ? { apikey: KEY } : { apikey: KEY, Authorization: 'Bearer ' + KEY };
async function todo(t) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const r = await fetch(`${URL_}/rest/v1/${t}?select=*&order=creado`, { headers: { ...H, Range: `${i}-${i + 999}` } });
    if (!r.ok) throw new Error(t + ': ' + r.status + ' ' + await r.text());
    const d = await r.json(); out.push(...d); if (d.length < 1000) break;
  }
  return out;
}

// --- Cálculos (copiados de index.html) ---
const MAXC = 400, FACTOR = { diaria: 1 / 30, semanal: 7 / 30, quincenal: 1 / 2, mensual: 1 };
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
function addPeriod(start, freq, i) {
  const s = parse(start); let d;
  if (freq === 'mensual') { d = new Date(s.getFullYear(), s.getMonth() + i, 1); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(s.getDate(), last)); }
  else { const step = { diaria: 1, semanal: 7, quincenal: 15 }[freq]; d = new Date(s); d.setDate(d.getDate() + step * i); }
  return d;
}
function fechas(l) {
  const out = [];
  if (l.frecuencia === 'diaria' && l.sinDomingo) { const d = parse(l.inicio); while (out.length < l.cuotas) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) out.push(ymd(d)); } return out; }
  for (let i = 1; i <= l.cuotas; i++) out.push(ymd(addPeriod(l.inicio, l.frecuencia, i)));
  return out;
}
function plan(l, dec) {
  const f10 = 10 ** dec, rnd = v => Math.round(v * f10) / f10;
  const n = Math.min(MAXC, Math.max(1, Math.round(+l.cuotas) || 1)), P = +l.capital || 0, r = (+l.tasa || 0) / 100 * (l.modo === 'total' ? 1 : FACTOR[l.frecuencia] || 1), f = fechas({ ...l, cuotas: n });
  const rows = []; let restoCap = P;
  for (let i = 0; i < n; i++) {
    let cap, int; const last = i === n - 1;
    if (l.modo === 'total') { cap = last ? restoCap : rnd(P / n); int = last ? rnd(P * r) - rows.reduce((a, x) => a + x.interes, 0) : rnd(P * r / n); }
    else if (l.modo === 'fijo') { cap = last ? restoCap : rnd(P / n); int = rnd(P * r); }
    else if (l.modo === 'soloint') { cap = last ? P : 0; int = rnd(P * r); }
    else { const c = r ? P * r / (1 - (1 + r) ** -n) : P / n; int = rnd(restoCap * r); cap = last ? restoCap : rnd(c - restoCap * r); }
    cap = rnd(cap); int = rnd(int); restoCap = rnd(restoCap - cap);
    rows.push({ fecha: f[i], total: rnd(cap + int) });
  }
  return rows;
}
// ---

const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()); // AAAA-MM-DD
const [prestamos, pagos, ajustes, clientes, subs] = await Promise.all(['prestamos', 'pagos', 'ajustes', 'clientes', 'push_subs'].map(t => t === 'ajustes' ? fetch(`${URL_}/rest/v1/ajustes?select=*`, { headers: H }).then(r => r.json()) : todo(t)));
const monedaDe = Object.fromEntries(ajustes.map(a => [a.user_id, a.moneda]));
const nombreCli = Object.fromEntries(clientes.map(c => [c.id, c.nombre]));
const porUsuario = {};
for (const l of prestamos) {
  const moneda = monedaDe[l.user_id] || 'COP', dec = ['COP', 'CLP', 'PYG', 'JPY'].includes(moneda) ? 0 : 2;
  const rows = plan(l, dec); let pool = pagos.filter(p => p.prestamo === l.id).reduce((a, p) => a + +p.monto, 0);
  const u = porUsuario[l.user_id] ||= { moneda, hoy: 0, nHoy: 0, atraso: 0, atrasados: new Set(), nombresHoy: [] };
  let tieneHoy = false;
  for (const r of rows) {
    const pag = Math.min(r.total, pool); pool -= pag; const falta = r.total - pag;
    if (falta <= 0.001) continue;
    if (r.fecha < hoy) { u.atraso += falta; u.atrasados.add(l.id); }
    else if (r.fecha === hoy) { u.hoy += falta; tieneHoy = true; }
  }
  if (tieneHoy) { u.nHoy++; u.nombresHoy.push(nombreCli[l.cliente] || 'Cliente'); }
}
const money = (v, m) => { try { return new Intl.NumberFormat('es-CO', { style: 'currency', currency: m, maximumFractionDigits: ['COP', 'CLP', 'PYG', 'JPY'].includes(m) ? 0 : 2 }).format(v); } catch { return String(Math.round(v)); } };

let enviados = 0, borrados = 0;
for (const s of subs) {
  const u = porUsuario[s.user_id];
  const PRUEBA = process.env.PRUEBA === 'true';
  if (!PRUEBA && (!u || (!u.nHoy && !u.atrasados.size))) continue;
  if (PRUEBA && (!u || (!u.nHoy && !u.atrasados.size))) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: 'Prueba de recordatorios', body: 'Las notificaciones funcionan. Hoy no tienes cobros ni atrasos.', tag: 'prueba' }), { TTL: 3600 }); enviados++; } catch (e) { console.log('Error enviando:', e.statusCode, e.body || e.message); }
    continue;
  }
  const partes = [];
  if (u.nHoy) partes.push(`Hoy cobras a ${u.nHoy} cliente${u.nHoy > 1 ? 's' : ''} (${money(u.hoy, u.moneda)})${u.nHoy <= 3 ? ': ' + u.nombresHoy.join(', ') : ''}.`);
  if (u.atrasados.size) partes.push(`${u.atrasados.size} préstamo${u.atrasados.size > 1 ? 's' : ''} atrasado${u.atrasados.size > 1 ? 's' : ''} por ${money(u.atraso, u.moneda)}.`);
  const payload = JSON.stringify({ title: u.nHoy ? 'Cobros de hoy' : 'Tienes cobros atrasados', body: partes.join(' '), tag: 'cobros-' + hoy, url: './' });
  try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 12 * 3600 }); enviados++; }
  catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { await fetch(`${URL_}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE', headers: H }); borrados++; }
    else console.log('Error enviando:', e.statusCode, e.body || e.message);
  }
}
console.log(`Fecha ${hoy}: ${subs.length} celulares registrados, ${enviados} avisos enviados, ${borrados} celulares dados de baja.`);
