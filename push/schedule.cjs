/* Lógica de agenda compartida: la usan la página (inline) y push/send.mjs (Node). Sin dependencias.
   Fechas como 'YYYY-MM-DD'; la aritmética es en UTC para no depender de la zona horaria. */
const Sched = (() => {
  const pad = n => String(n).padStart(2, '0');
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const ymdU = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return ymdU(d); };
  const diff = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
  /* Agenda que se corre: cada tarea flexible pendiente que quedó en el pasado se mueve a hoy y empuja a las siguientes.
     Las tareas con fecha fija no se mueven. */
  function schedule(tasks, doneMap, today) {
    const shifts = {}; const out = [];  // cada ruta (ventas, técnico) se corre por separado
    for (const t of tasks) {
      const done = doneMap[t.id];
      if (t.fixed) { out.push(Object.assign({}, t, { date: t.d, done, moved: 0 })); continue; }
      if (done) { out.push(Object.assign({}, t, { date: t.d, done, moved: 0 })); continue; }
      const k = t.track || 'ventas'; let shift = shifts[k] || 0;
      let date = addDays(t.d, shift);
      if (date < today) { shift += diff(today, date); date = today; }
      shifts[k] = shift;
      out.push(Object.assign({}, t, { date, done, moved: diff(date, t.d) }));
    }
    return out;
  }
  /* Tareas que se muestran en "Hoy". */
  const todayTasks = (S, today) => S.filter(t => t.date === today || (t.done === today && t.date !== today));
  return { schedule, todayTasks, addDays, diff, parse };
})();
//--node-export
if (typeof module === 'object' && module.exports) module.exports = Sched;
