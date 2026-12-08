// Envía las notificaciones diarias. Corre en GitHub Actions (ver .github/workflows/push.yml).
// Variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (opcional),
//            MODE=morning|afternoon (opcional), DRY_RUN=1 con DRY_PROGRESS=<archivo json {done,times}> (sin red), TODAY_OVERRIDE=YYYY-MM-DD.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Sched = require('./schedule.cjs');
const { tasks } = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8'));

const APP_URL = 'https://babysweethomegt-rgb.github.io/roadmap-ia/';
const env = process.env;
const todayGT = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const TODAY = env.TODAY_OVERRIDE || todayGT();
// El modo sale de la hora de Guatemala. GitHub a veces corre el cron con horas de retraso:
// fuera de las ventanas no se envía nada, para no mandar "buenos días" de noche.
const hourGT = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Guatemala', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
const autoMode = hourGT >= 6 && hourGT < 11 ? 'morning' : hourGT >= 16 && hourGT < 21 ? 'afternoon' : '';
const MODE = (env.MODE || autoMode).toLowerCase();
if (!MODE) { console.log(`Hora de Guatemala ${hourGT}:00 fuera de las ventanas (6-11 y 16-21). No se envía nada.`); process.exit(0); }

export function buildMessage(done, mode, today = TODAY) {
  const list = Sched.todayTasks(Sched.schedule(tasks, done || {}, today), today);
  const pending = list.filter(t => !t.done);
  const url = APP_URL + '#inicio';
  if (mode === 'morning') {
    if (!list.length) return { title: 'Buenos días · tu roadmap de hoy', body: 'Hoy no tienes tareas. Día de descanso o adelanta la siguiente.', url };
    return { title: 'Buenos días · tu roadmap de hoy', body: `${list.length} ${list.length === 1 ? 'tarea' : 'tareas'} hoy: ${list[0].t}`, url };
  }
  if (pending.length) return { title: 'Roadmap IA · pendientes de hoy', body: `Te faltan ${pending.length} ${pending.length === 1 ? 'tarea' : 'tareas'} de hoy: ${pending[0].t}`, url };
  if (list.length) return { title: 'Roadmap IA', body: '¡Día completo! 🎉 Terminaste todas las tareas de hoy.', url };
  return null; // sin tareas hoy: no se molesta por la tarde
}

if (env.DRY_RUN) {
  const done = env.DRY_PROGRESS ? JSON.parse(readFileSync(env.DRY_PROGRESS, 'utf8')).done : {};
  console.log(`DRY_RUN hoy=${TODAY} (America/Guatemala)`);
  for (const m of ['morning', 'afternoon']) console.log(m, '->', JSON.stringify(buildMessage(done, m)));
  process.exit(0);
}

const need = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'].filter(k => !env[k]);
if (need.length) { console.error('Faltan variables: ' + need.join(', ')); process.exit(1); }
const base = env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1';
const H = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, ...(String(env.SUPABASE_SERVICE_ROLE_KEY).startsWith('eyJ') ? { Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY } : {}) };
const get = async p => { const r = await fetch(base + p, { headers: H }); if (!r.ok) throw new Error(`GET ${p.split('?')[0]} ${r.status}`); return r.json(); };

const wp = await import('web-push'); const webpush = wp.default ?? wp;
webpush.setVapidDetails(env.VAPID_SUBJECT || APP_URL, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

const subs = await get('/push_subscriptions?select=id,user_id,endpoint,subscription');
const progress = await get('/progress?select=user_id,done');
const doneBy = Object.fromEntries(progress.map(p => [p.user_id, p.done || {}]));
const byUser = {};
for (const s of subs) (byUser[s.user_id] ||= []).push(s);
console.log(`Modo ${MODE}, hoy ${TODAY}, usuarios con suscripción: ${Object.keys(byUser).length}`);

let sent = 0, removed = 0, failed = 0;
for (const [uid, list] of Object.entries(byUser)) {
  const msg = buildMessage(doneBy[uid], MODE);
  if (!msg) { console.log('Sin mensaje para un usuario (no hay tareas hoy).'); continue; }
  for (const s of list) {
    try { await webpush.sendNotification(s.subscription, JSON.stringify(msg), { TTL: 3600, urgency: 'normal' }); sent++; }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        const r = await fetch(`${base}/push_subscriptions?id=eq.${encodeURIComponent(s.id)}`, { method: 'DELETE', headers: H });
        if (r.ok) removed++; else failed++;
      } else { failed++; console.error('Error de envío', e.statusCode || '', e.message); }
    }
  }
}
console.log(`Enviadas ${sent}, eliminadas ${removed}, fallidas ${failed}`);
if (failed && !sent) process.exit(1);
