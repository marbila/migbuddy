// MigBuddy · pantallas y navegación.
// Todos los textos pasan por t() (js/i18n.js): el texto en español es la clave y el inglés está en el diccionario.
import * as S from './store.js';
import {
  esc, fmtDateTime, fmtDate, fmtTime, fmtDuration, fmtAgo, fmtMonth, toLocalInput, fromLocalInput, todayKey, nowHHMM,
  metricFields, painField, bindMetricInputs, readMetricValues, formatValue,
  toast, modal, confirmModal, saveFile, icon,
} from './ui.js';
import { notifySupport, askPermission, showNotification } from './notify.js';
import { t, setLang, getLang } from './i18n.js';

setLang(S.getSettings().lang);
const app = document.getElementById('app');
bindMetricInputs(app);

// Nombres traducidos de cosas guardadas en español (métricas por defecto, fases, tipos).
const metricName = (m) => (m ? t(m.name) : t('Métrica eliminada'));
const phaseName = (p) => t(S.PHASES[p] || p);
const kindText = (k) => t(S.kindLabel(k));

// Tipo de ataque: lista de tipos + los escritos antes + «Otro tipo» para escribir uno nuevo.
const kindList = () => [...Object.keys(S.KINDS), ...S.customKinds()];
const kindName = (ep) => kindText(ep.kind);
const kindClass = (k) => (k === 'migraine' ? 'm' : S.NO_PAIN_KINDS.includes(k) ? 'p' : 'h');
function kindPicker(kind = 'unknown') {
  const list = kindList();
  if (kind && !list.includes(kind)) list.push(kind); // tipo antiguo que ya no está en la lista
  return `<div class="opts kind-pick" role="group" aria-label="${esc(t('Tipo'))}">${list.map((k) =>
    `<button type="button" data-kind="${esc(k)}" class="${k === kind ? 'on' : ''}" aria-pressed="${k === kind}">${esc(kindText(k))}</button>`).join('')}
    <button type="button" data-kind="__other" aria-pressed="false">${esc(t('+ Otro tipo'))}</button></div>
    <input type="text" data-kind-other placeholder="${esc(t('Escribe el tipo'))}" hidden style="margin-top:8px">`;
}
function pickedKind(root) {
  const on = root.querySelector('.kind-pick [data-kind].on');
  if (!on) return 'unknown';
  if (on.dataset.kind === '__other') return root.querySelector('[data-kind-other]').value.trim() || 'unknown';
  return on.dataset.kind;
}
app.addEventListener('click', (e) => {
  const b = e.target.closest('.kind-pick [data-kind]');
  if (!b) return;
  const pick = b.parentElement;
  pick.querySelectorAll('[data-kind]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  const other = pick.nextElementSibling;
  other.hidden = b.dataset.kind !== '__other';
  if (!other.hidden) return other.focus();
  pick.dispatchEvent(new Event('kindchange', { bubbles: true }));
});
app.addEventListener('change', (e) => {
  if (e.target.matches('[data-kind-other]') && e.target.value.trim()) {
    e.target.previousElementSibling.dispatchEvent(new Event('kindchange', { bubbles: true }));
  }
});

// ---------- navegación ----------
function parseRoute() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { parts: path.split('/').filter(Boolean), q: Object.fromEntries(new URLSearchParams(query)) };
}
export const go = (hash) => { location.hash = hash; };

function render() {
  const { parts, q } = parseRoute();
  const [a, b, c, d] = parts;
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.classList.toggle('active', el.dataset.nav === a);
    el.textContent = t({ historial: 'Historial', ajustes: 'Ajustes' }[el.dataset.nav]);
  });
  document.querySelector('.brand')?.setAttribute('aria-label', t('Inicio'));
  let view;
  if (!a) view = homeView();
  else if (a === 'episodio' && b && !c) view = episodeView(b);
  else if (a === 'episodio' && c === 'fase') view = phaseView(b, d);
  else if (a === 'episodio' && c === 'registro') view = wizardView(b, Number(d) || 1);
  else if (a === 'episodio' && c === 'medicacion') view = medView(b, q);
  else if (a === 'episodio' && c === 'control') view = checkinView(b, d);
  else if (a === 'episodio' && c === 'cerrar') view = closeView(b);
  else if (a === 'episodio' && c === 'nota') view = noteView(b);
  else if (a === 'pasado') view = pastView();
  else if (a === 'empezar') view = startView();
  else if (a === 'diario') view = dailyView(q.fecha);
  else if (a === 'historial') view = historyView();
  else if (a === 'ajustes') view = settingsView();
  else if (a === 'metrica') view = metricView(b);
  else view = notFound();
  app.innerHTML = view.html;
  app.querySelectorAll('form').forEach((f) => { f.noValidate = true; }); // avisos propios en vez de los del navegador
  view.mount?.(app);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);

// Si no se tocó el campo de hora (sigue siendo «ahora»), usa la hora exacta.
function pickedTime(input) {
  if (!input.value || input.value === input.defaultValue) return S.nowISO();
  return fromLocalInput(input.value);
}

const backHome = () => `<a class="btn" href="#/">${t('Volver al inicio')}</a>`;
const notFound = () => ({ html: `<p class="empty">${t('Pantalla no encontrada.')}</p>${backHome()}` });
const missing = () => ({ html: `<p class="empty">${t('Ese episodio ya no existe.')}</p>${backHome()}` });

// ---------- inicio ----------
function homeView() {
  const ep = S.openEpisode();
  return ep ? activeHome(ep) : idleHome();
}

function greeting() {
  const h = new Date().getHours();
  return t(h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches');
}

// Días con dolor de un mes (m: 0-11) a partir de S.painDays().
function monthStats(days, y, m) {
  const prefix = `${y}-${String(m + 1).padStart(2, '0')}-`;
  const ks = Object.keys(days).filter((k) => k.startsWith(prefix) && days[k] !== 'phase');
  return { pain: ks.length, migraine: ks.filter((k) => days[k] === 'migraine').length };
}

// Últimas 4 semanas (de lunes a domingo), con los días de dolor marcados.
function weeksStrip(days) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(today.getDate() - ((today.getDay() + 6) % 7) - 21);
  const cells = [];
  for (let i = 0; i < 28; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const kind = days[todayKey(d)];
    const cls = [{ migraine: 'm', headache: 'h', phase: 'p' }[kind] || '', d > today ? 'future' : '', d.getTime() === today.getTime() ? 'today' : ''].join(' ');
    cells.push(`<span class="${cls}">${d.getDate()}</span>`);
  }
  const heads = getLang() === 'es' ? ['L', 'M', 'X', 'J', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return `<div class="weeks" aria-label="${esc(t('Últimas 4 semanas'))}">${heads.map((x) => `<b>${x}</b>`).join('')}${cells.join('')}</div>`;
}

function idleHome() {
  const all = S.episodes();
  const last = all.slice(0, 5);
  const today = S.getDailyLog(todayKey());
  const days = S.painDays();
  const now = new Date();
  const from = new Date(now); from.setDate(now.getDate() - 29);
  const painKeys = Object.keys(days).filter((k) => days[k] !== 'phase'); // pródromo/postdromo no son días de dolor
  const recentKeys = painKeys.filter((k) => k >= todayKey(from) && k <= todayKey(now));
  const month = { pain: recentKeys.length, migraine: recentKeys.filter((k) => days[k] === 'migraine').length };
  const lastKey = painKeys.sort().at(-1);
  let since = null;
  if (lastKey) {
    const [y, mo, da] = lastKey.split('-').map(Number);
    const t0 = new Date(now); t0.setHours(0, 0, 0, 0);
    since = Math.max(0, Math.round((t0 - new Date(y, mo - 1, da)) / 86400000));
  }
  return {
    html: `
      <div class="hello"><p class="eyebrow">${esc(fmtDate(S.nowISO()))}</p><h1>${greeting()}</h1></div>

      <div class="card stats">
        <div class="stat-row">
          <div class="stat"><div class="num">${month.pain}</div><div class="lbl">${t('días con dolor en 30 días')}</div></div>
          <div class="stat"><div class="num lilac">${month.migraine}</div><div class="lbl">${t('de ellos, con migraña')}</div></div>
          <div class="stat"><div class="num">${since ?? '–'}</div><div class="lbl">${t('días sin dolor')}</div></div>
        </div>
        ${weeksStrip(days)}
        <div class="legend"><span><i class="m"></i>${t('Migraña')}</span><span><i class="h"></i>${t('Otro dolor')}</span><span><i class="p"></i>${t('Pródromo o postdromo')}</span></div>
      </div>

      <h3 class="sec">${t('¿Empieza algo?')}</h3>
      <a class="tile primary wide" href="#/empezar">${icon('bolt')}<strong>${t('Empieza un registro')}</strong><span>${t('Migraña, cefalea… lo eliges al empezar')}</span></a>
      <div class="link-list">
        <a href="#/pasado">${icon('calendar')}<span class="grow">${t('Registrar uno pasado')}</span>${icon('chevron')}</a>
        <a href="#/diario">${icon('book')}<span class="grow">${t('Tu día: sueño, estrés, agua…')}</span>${today ? `<span class="tag done">${t('hecho')}</span>` : ''}${icon('chevron')}</a>
      </div>

      ${dailyMedsCard()}

      <div class="sec-head"><h3 class="sec">${t('Últimos registros')}</h3>${all.length > last.length ? `<a href="#/historial">${t('Ver todo')}</a>` : ''}</div>
      ${last.length ? last.map(episodeListItem).join('') : `<div class="card empty-card">${t('Aquí verás tus migrañas y dolores de cabeza.')}</div>`}
    `,
    mount: mountDailyMeds,
  };
}

// ---------- empezar: ¿qué tipo de ataque es? ----------
function startView() {
  if (S.openEpisode()) return { html: `<p class="empty">${t('Ya hay un episodio en curso.')}</p>${backHome()}` };
  return {
    html: `
      <h1>${t('¿Qué tipo de ataque es?')}</h1>
      <p class="muted small">${t('Si aún no lo sabes, elige «No lo sé aún». Podrás cambiarlo después.')}</p>
      <div class="link-list type-list">${kindList().map((k) =>
        `<button type="button" data-start="${esc(k)}"><span class="kind-dot ${kindClass(k)}" aria-hidden="true"></span><span class="grow">${esc(kindText(k))}</span>${icon('chevron')}</button>`).join('')}</div>
      <form class="card form-card" data-form="other" style="margin-top:14px">
        <div class="field"><label for="ok">${t('Otro tipo')}</label>
          <input id="ok" type="text" placeholder="${esc(t('Ej.: cefalea por esfuerzo'))}" autocomplete="off"></div>
        <button class="btn" type="submit" style="margin-bottom:16px">${t('Empezar con este tipo')}</button>
      </form>
      <a class="btn ghost" href="#/">${t('Cancelar')}</a>`,
    mount(root) {
      root.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => startFlow(b.dataset.start)));
      root.querySelector('[data-form=other]').addEventListener('submit', (e) => {
        e.preventDefault();
        const k = root.querySelector('#ok').value.trim();
        if (!k) return toast(t('Escribe el tipo'));
        startFlow(k);
      });
    },
  };
}

async function startFlow(kind = 'unknown') {
  if (S.openEpisode()) return go('#/');
  const recent = S.recentEpisode();
  if (recent) {
    const choice = await modal({
      title: t('¿Es un episodio nuevo?'),
      html: `<p>${t('Tu último episodio terminó {ago} ({when}).', { ago: `<strong>${esc(fmtAgo(recent.endedAt))}</strong>`, when: esc(fmtDateTime(recent.endedAt)) })}</p>
             <p class="muted">${t('Si el dolor ha vuelto, puede ser el mismo episodio.')}</p>`,
      buttons: [
        { label: t('Es uno nuevo'), value: 'new', cls: 'primary' },
        { label: t('Es el mismo: continuar'), value: 'same' },
        { label: t('Cancelar'), value: null, cls: 'ghost' },
      ],
    });
    if (!choice) return go('#/');
    if (choice === 'same') {
      S.reopenEpisode(recent.id);
      if (kind === 'migraine' || recent.kind === 'unknown') S.setEpisodeKind(recent.id, kind);
      toast(t('Episodio reabierto'));
      return go(startWizard(recent.id));
    }
  }
  const ep = S.startEpisode(kind);
  toast(t('{kind}: empezó a las {time}', { kind: kindText(kind), time: fmtTime(ep.startedAt) }));
  go(startWizard(ep.id));
}

const QUICK_METRICS = ['m_lugar', 'm_intensidad'];

// ---------- registro paso a paso ----------
// Una pregunta por pantalla. Cada paso muestra unas métricas concretas (ids) o «el resto» de una fase,
// así las métricas que crees en Ajustes también aparecen. Los pasos sin métricas activas se saltan.
const STEPS = [
  { key: 'intensidad', q: '¿Cuánto te duele?', ids: ['m_intensidad'] },
  { key: 'lugar', q: '¿Dónde estabas cuando empezó?', ids: ['m_lugar'] },
  { key: 'sintomas', q: '¿Qué síntomas tienes?', rest: 'during' },
  { key: 'desencadenantes', q: '¿Qué crees que lo ha provocado?', ids: ['m_desencadenantes'] },
  { key: 'previo', q: '¿Lo notaste venir?', rest: 'early', first: 'm_prodromo', also: ['m_palabras'] },
  { key: 'regla', q: '¿Tienes la regla?', ids: ['m_regla_ep'] },
  { key: 'alivio', q: '¿Qué has probado para aliviarlo?', ids: ['m_alivio'] },
  { key: 'actividades', q: '¿Cómo ha afectado a lo que hacías?', ids: ['m_afectacion'] },
  { key: 'zona', q: '¿Dónde te duele?', ids: ['m_zona'] },
  { key: 'nota', q: '¿Quieres añadir una nota?', note: true },
];
const QUICK_STEPS = ['intensidad', 'lugar'];

function wizardSteps() {
  const quick = S.getSettings().startMode === 'quick';
  const claimed = new Set(STEPS.flatMap((s) => s.ids || []));
  const used = new Set();
  const out = [];
  for (const step of STEPS) {
    if (quick && !QUICK_STEPS.includes(step.key)) continue;
    if (step.note) { out.push({ ...step, metrics: [] }); continue; }
    let ms = step.ids
      ? step.ids.map((id) => S.getMetric(id)).filter((m) => m?.active)
      : S.activeMetrics(step.rest).filter((m) => !claimed.has(m.id) && !used.has(m.id));
    // `also`: métricas que se preguntan en este paso aunque ya salieran en otro (cada fase guarda su valor).
    if (step.also) ms = [...step.also.map((id) => S.getMetric(id)).filter((m) => m?.active && m.phases.includes(step.rest) && !ms.includes(m)), ...ms];
    if (step.first) ms = [...ms.filter((m) => m.id === step.first), ...ms.filter((m) => m.id !== step.first)];
    ms.forEach((m) => used.add(m.id));
    if (ms.length) out.push({ ...step, metrics: ms, phase: step.rest });
  }
  return out;
}
const startWizard = (epId) => `#/episodio/${epId}/registro/1`;

function wizardView(epId, n) {
  const ep = S.getEpisode(epId);
  if (!ep) return missing();
  const steps = wizardSteps();
  const step = steps[n - 1];
  if (!step) return notFound();
  const total = steps.length;
  // Cada métrica muestra lo que ya respondiste en la fase de este paso.
  const values = {};
  for (const m of step.metrics) {
    const v = S.episodeValues(ep, step.phase || m.phases[0])[m.id];
    if (v !== undefined) values[m.id] = v;
  }
  const single = step.metrics.length === 1;
  const body = step.note
    ? `<div class="field"><textarea id="wn" rows="7" placeholder="${esc(t('Escribe lo que quieras recordar'))}"></textarea>
        <div class="chips" style="margin-top:10px">
          <button type="button" class="chip" data-ins="time">${t('Hora actual')}</button>
          <button type="button" class="chip" data-ins="${esc(t('Tomé: '))}">${t('Tomé…')}</button>
          <button type="button" class="chip" data-ins="${esc(t('El dolor subió a '))}">${t('El dolor subió a…')}</button>
          <button type="button" class="chip" data-ins="${esc(t('El dolor bajó a '))}">${t('El dolor bajó a…')}</button>
        </div></div>`
    : metricFields(step.metrics, values);
  const isLast = n === total;
  return {
    html: `
      <div class="wiz-head">
        <div class="wiz-bar"><span style="width:${Math.round((n / total) * 100)}%"></span></div>
        <span class="wiz-count">${n}/${total}</span>
      </div>
      <h1 class="wiz-q">${t(step.q)}</h1>
      ${step.metrics.some((m) => m.type === 'multi') && single ? `<p class="muted small">${t('Puedes marcar varias.')}</p>` : ''}
      <form class="wiz-body ${single ? 'wiz-single' : ''}">${body}</form>
      <div class="actions-bar wiz-nav">
        <button class="btn ghost" type="button" data-do="back" aria-label="${esc(t('Atrás'))}">←</button>
        <button class="btn primary" type="button" data-do="next"></button>
      </div>`,
    mount(root) {
      const form = root.querySelector('form');
      const next = root.querySelector('[data-do=next]');
      const note = root.querySelector('#wn');
      const filled = () => (note ? note.value.trim() !== '' : Object.keys(readMetricValues(form)).length > 0);
      const paint = () => { next.textContent = isLast ? t('Terminar') : filled() ? t('Siguiente') : t('Saltar'); };
      paint();
      form.addEventListener('click', () => setTimeout(paint));
      form.addEventListener('input', paint);
      root.querySelectorAll('[data-ins]').forEach((b) => b.addEventListener('click', () => {
        const ins = b.dataset.ins === 'time' ? `[${nowHHMM()}] ` : b.dataset.ins;
        const pre = note.value && !/\s$/.test(note.value) ? '\n' : '';
        note.value += pre + ins;
        note.focus();
        paint();
      }));
      const saveStep = () => {
        if (note) { if (note.value.trim()) S.addNote(epId, note.value); return; }
        const v = readMetricValues(form);
        const byPhase = {};
        for (const m of step.metrics) {
          const p = step.phase || m.phases[0];
          (byPhase[p] ??= { values: {}, ids: [] }).ids.push(m.id);
          if (v[m.id] !== undefined) byPhase[p].values[m.id] = v[m.id];
        }
        for (const [p, { values: vals, ids }] of Object.entries(byPhase)) S.saveStepValues(epId, p, vals, ids);
      };
      root.querySelector('[data-do=back]').addEventListener('click', () => {
        saveStep();
        go(n > 1 ? `#/episodio/${epId}/registro/${n - 1}` : '#/');
      });
      next.addEventListener('click', () => {
        saveStep();
        if (!isLast) return go(`#/episodio/${epId}/registro/${n + 1}`);
        const cur = S.getEpisode(epId);
        toast(t('Guardado'));
        go(!cur.endedAt && !cur.meds.length ? `#/episodio/${epId}/medicacion` : '#/');
      });
    },
  };
}

function activeHome(ep) {
  const settings = S.getSettings();
  const ck = S.pendingCheckin(ep);
  const due = ck && new Date(ck.dueAt) <= new Date();
  const openHours = (Date.now() - new Date(ep.startedAt).getTime()) / 3600000;
  const lastMed = ep.meds.at(-1);
  return {
    html: `
      ${due ? `<div class="banner due"><strong>${t('Toca el control {n}.', { n: ck.n })}</strong> ${t('¿Cómo te encuentras?')}
          <a class="btn primary" style="margin:10px 0 0" href="#/episodio/${ep.id}/control/${ck.id}">${t('Responder ahora')}</a></div>` : ''}
      ${!due && openHours >= settings.closeReminderHours ? `<div class="banner">${t('Este episodio lleva abierto {d}. ¿Ya ha terminado?', { d: esc(fmtDuration(Date.now() - new Date(ep.startedAt))) })}
          <a class="btn" style="margin:10px 0 0" href="#/episodio/${ep.id}/cerrar">${t('Cerrar episodio')}</a></div>` : ''}
      <div class="card highlight">
        <h3>${t('{kind} en curso', { kind: esc(kindName(ep)) })}</h3>
        <div class="timer" data-since="${esc(ep.startedAt)}">${esc(fmtDuration(Date.now() - new Date(ep.startedAt)))}</div>
        <p class="muted">${t('Empezó {when}', { when: esc(fmtDateTime(ep.startedAt)) })}</p>
        ${lastMed ? `<div class="kv"><span>${t('Última medicación')}</span><span>${esc(lastMed.name)} ${esc(lastMed.dose)} · ${esc(fmtTime(lastMed.at))}</span></div>` : ''}
        ${ck && !due ? `<div class="kv"><span>${t('Control {n}', { n: ck.n })}</span><span>${esc(fmtTime(ck.dueAt))} · ${t('en')} <span data-until="${esc(ck.dueAt)}">${esc(fmtDuration(new Date(ck.dueAt) - Date.now()))}</span></span></div>
          <p class="small muted" style="margin:8px 0 0">${t('Te avisaré si la app sigue abierta. Si vas a cerrarla, pide a Siri: «temporizador de {d}».', { d: esc(siriDuration(new Date(ck.dueAt) - Date.now())) })}</p>` : ''}
        ${!ep.meds.length ? `<p class="small muted" style="margin-top:8px">${t('Cuando tomes la medicación, regístrala: {d} después te preguntaré cómo estás.', { d: esc(fmtDuration(settings.checkin1Minutes * 60000)) })}</p>` : ''}
      </div>
      <a class="btn primary big" href="#/episodio/${ep.id}/medicacion">${t('Tomé medicación')}</a>
      <div class="btn-row">
        <a class="btn" href="${startWizard(ep.id)}">${t('Completar registro')}</a>
        <a class="btn" href="#/episodio/${ep.id}/nota">${t('Añadir nota')}</a>
      </div>
      <a class="btn" style="margin-top:10px" href="#/episodio/${ep.id}">${t('Ver detalle')}</a>
      <a class="btn" style="margin-top:10px" href="#/episodio/${ep.id}/cerrar">${t('Cerrar episodio')}</a>
      ${dailyMedsCard()}
    `,
    mount: mountDailyMeds,
  };
}

// «2 horas y 15 minutos», para dictárselo a Siri.
function siriDuration(ms) {
  const total = Math.max(1, Math.round(ms / 60000));
  const h = Math.floor(total / 60), m = total % 60;
  const hs = h ? `${h} ${t(h > 1 ? 'horas' : 'hora')}` : '';
  const mins = m ? `${m} ${t(m > 1 ? 'minutos' : 'minuto')}` : '';
  return [hs, mins].filter(Boolean).join(` ${t('y')} `);
}

function episodeListItem(ep) {
  const intensities = ep.entries.map((e) => e.values.m_intensidad).filter((v) => typeof v === 'number');
  const max = intensities.length ? Math.max(...intensities) : null;
  const dur = ep.endedAt ? fmtDuration(new Date(ep.endedAt) - new Date(ep.startedAt)) : t('en curso');
  const meds = ep.meds.length ? ` · ${ep.meds.length} ${t(ep.meds.length > 1 ? 'medicaciones' : 'medicación')}` : '';
  return `<a class="list-item ep-item" href="#/episodio/${ep.id}">
    <span class="kind-dot ${kindClass(ep.kind)}" aria-hidden="true"></span>
    <div class="grow"><div>${esc(kindName(ep))}</div>
      <div class="meta">${esc(fmtDateTime(ep.startedAt))} · ${esc(dur)}${meds}</div></div>
    ${max ? `<span class="tag value">${max}/10</span>` : !ep.endedAt ? `<span class="tag value">${t('abierto')}</span>` : ''}
    ${icon('chevron')}
  </a>`;
}

// ---------- registrar fase (síntomas) ----------
function phaseView(epId, phase) {
  const ep = S.getEpisode(epId);
  if (!ep) return missing();
  const isQuick = phase === 'rapido';
  const isStart = phase === 'inicio' || isQuick;
  const phases = isStart ? ['early', 'during'] : [phase];
  if (!phases.every((p) => S.PHASES[p])) return notFound();
  const shown = new Set(); // una métrica en varias fases solo se pregunta una vez
  // Al empezar, la intensidad va la primera, en su propia tarjeta.
  const intensity = isStart && !isQuick ? S.activeMetrics('during').find((m) => m.id === 'm_intensidad') : null;
  if (intensity) shown.add(intensity.id);
  const first = intensity ? `<section class="card form-card" data-phase="during">${metricFields([intensity])}</section>` : '';
  const sections = first + phases.map((p) => {
    const ms = S.activeMetrics(p)
      .filter((m) => !isQuick || QUICK_METRICS.includes(m.id))
      .filter((m) => !shown.has(m.id) && shown.add(m.id));
    if (isQuick && !ms.length) return '';
    return `<section class="card form-card" data-phase="${p}">
      ${isStart && !isQuick ? `<h3>${esc(phaseName(p))}</h3>` : ''}
      ${ms.length ? metricFields(ms) : `<p class="muted">${t('No hay métricas activas en esta fase. Puedes añadirlas en Ajustes.')}</p>`}
    </section>`;
  }).join('');
  return {
    html: `
      <div class="page-head"><h1>${isStart ? t('¿Qué notas?') : esc(phaseName(phase))}</h1>
        ${isStart ? `<a class="skip" href="#/episodio/${epId}/medicacion">${t('Saltar')}</a>` : ''}</div>
      <p class="muted small">${t('Todo es opcional: marca solo lo que quieras.')}</p>
      ${isQuick ? `<a class="skip" style="display:inline-block;margin-bottom:12px" href="#/episodio/${epId}/fase/inicio">${t('Ver todos los síntomas')}</a>` : ''}
      <form>${sections}
        <div class="actions-bar">
          <a class="btn ghost" href="#/">${t(isStart ? 'Ahora no' : 'Cancelar')}</a>
          <button class="btn primary" type="submit">${t(isStart ? 'Guardar y seguir' : 'Guardar')}</button>
        </div>
      </form>`,
    mount(root) {
      root.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const byPhase = {};
        root.querySelectorAll('section[data-phase]').forEach((sec) => {
          Object.assign(byPhase[sec.dataset.phase] ??= {}, readMetricValues(sec));
        });
        for (const p of phases) if (byPhase[p]) S.addEntry(epId, p, byPhase[p]);
        toast(t('Guardado'));
        go(isStart ? `#/episodio/${epId}/medicacion` : '#/');
      });
    },
  };
}

// ---------- medicación ----------
function medView(epId, q) {
  const ep = S.getEpisode(epId);
  if (!ep) return missing();
  const catalog = S.getData().medications;
  const step = q.paso || (ep.meds.length ? 'extra' : 'initial');
  const stepText = { initial: 'Primera medicación', checkin1: 'Medicación tras el control 1', checkin2: 'Medicación tras el control 2', extra: 'Otra medicación' }[step] || 'Medicación';
  return {
    html: `
      <h1>${t(stepText)}</h1>
      ${catalog.length ? `<div class="label" style="font-weight:600;margin-bottom:8px">${t('Habituales')}</div>
        <div class="chips">${catalog.map((m) => `<button type="button" class="chip" data-name="${esc(m.name)}" data-dose="${esc(m.dose)}">${esc(m.name)}${m.dose ? ` · ${esc(m.dose)}` : ''}</button>`).join('')}</div>` : ''}
      <form>
        <div class="field"><label for="mname">${t('Medicamento')}</label>
          <input id="mname" type="text" list="medlist" autocomplete="off" placeholder="${esc(t('Nombre'))}">
          <datalist id="medlist">${catalog.map((m) => `<option value="${esc(m.name)}">`).join('')}</datalist></div>
        <div class="field"><label for="mdose">${t('Dosis')}</label>
          <input id="mdose" type="text" autocomplete="off" placeholder="${esc(t('Ej.: 50 mg, 1 comprimido'))}"></div>
        <div class="field"><label for="mat">${t('Hora de la toma')}</label>
          <input id="mat" type="datetime-local" value="${toLocalInput()}"></div>
        <button class="btn primary" type="submit">${t('Guardar medicación')}</button>
        <a class="btn ghost" href="#/">${t('Cancelar')}</a>
      </form>`,
    mount(root) {
      const name = root.querySelector('#mname');
      const dose = root.querySelector('#mdose');
      root.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
        root.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
        chip.classList.add('on');
        name.value = chip.dataset.name;
        dose.value = chip.dataset.dose;
      }));
      root.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!name.value.trim()) { name.focus(); return toast(t('Escribe el medicamento')); }
        askPermission(); // la primera vez, iOS pide permiso para notificar los controles
        const at = pickedTime(root.querySelector('#mat'));
        S.addMed(epId, { name: name.value, dose: dose.value, at, step });
        const ck = S.pendingCheckin(S.getEpisode(epId));
        toast(ck ? t('Guardado. Control {n} a las {time}', { n: ck.n, time: fmtTime(ck.dueAt) }) : t('Medicación guardada'));
        go('#/');
      });
    },
  };
}

// ---------- controles (2 h y 3 h) ----------
function checkinView(epId, ckId) {
  const ep = S.getEpisode(epId);
  const ck = ep?.checkins.find((c) => c.id === ckId);
  if (!ck) return missing();
  if (ck.doneAt) return { html: `<p class="empty">${t('Este control ya está respondido.')}</p><a class="btn" href="#/">${t('Volver')}</a>` };
  const lastMed = ep.meds.at(-1);
  return {
    html: `
      <h1>${t('Control {n}', { n: ck.n })}</h1>
      ${lastMed ? `<p class="muted">${t('Última medicación: {med}, {ago}.', { med: esc(`${lastMed.name} ${lastMed.dose}`.trim()), ago: esc(fmtAgo(lastMed.at)) })}</p>` : ''}
      <form>
        <div class="field"><div class="label">${t('¿Cuánto dolor tienes ahora?')}</div>${painField('pain')}</div>
        <div class="field" data-metric="tookMed" data-type="boolean"><div class="label">${t('¿Vas a tomar otra medicación?')}</div>
          <input type="hidden" name="tookMed" value="">
          <div class="choice"><button type="button" data-act="pick" data-v="true">${t('Sí')}</button><button type="button" data-act="pick" data-v="false">${t('No')}</button></div></div>
        <button class="btn primary" type="submit">${t('Guardar')}</button>
        <button class="btn ghost" type="button" data-do="skip">${t('Saltar este control')}</button>
      </form>`,
    mount(root) {
      root.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = readMetricValues(root);
        if (v.pain === undefined) return toast(t('Marca cuánto dolor tienes (0 si no hay)'));
        S.completeCheckin(epId, ckId, { pain: v.pain, tookMed: v.tookMed });
        if (v.tookMed) return go(`#/episodio/${epId}/medicacion?paso=checkin${ck.n}`);
        if (v.pain === 0) {
          const close = await confirmModal(t('Sin dolor'), `<p>${t('¿Cerramos el episodio?')}</p>`, t('Cerrar episodio'));
          return go(close ? `#/episodio/${epId}/cerrar` : '#/');
        }
        const next = S.pendingCheckin(S.getEpisode(epId));
        toast(next ? t('Guardado. Control {n} a las {time}', { n: next.n, time: fmtTime(next.dueAt) }) : t('Control guardado'));
        go('#/');
      });
      root.querySelector('[data-do=skip]').addEventListener('click', () => {
        S.skipCheckin(epId, ckId);
        go('#/');
      });
    },
  };
}

// ---------- nota rápida ----------
function noteView(epId) {
  const ep = S.getEpisode(epId);
  if (!ep) return missing();
  return {
    html: `
      <h1>${t('Nota')}</h1>
      <form>
        <div class="field"><label for="nt">${t('¿Qué quieres apuntar?')}</label>
          <textarea id="nt" rows="5" placeholder="${esc(t('Ej.: empezó al salir de una reunión con mucha luz'))}"></textarea></div>
        <button class="btn primary" type="submit">${t('Guardar nota')}</button>
        <a class="btn ghost" href="#/">${t('Cancelar')}</a>
      </form>`,
    mount(root) {
      root.querySelector('#nt').focus();
      root.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!root.querySelector('#nt').value.trim()) return toast(t('Escribe la nota'));
        S.addNote(epId, root.querySelector('#nt').value);
        toast(t('Nota guardada'));
        history.back();
      });
    },
  };
}

// ---------- medicación diaria (tarjeta de inicio) ----------
function dailyMedsCard() {
  const meds = S.getData().dailyMeds;
  if (!meds.length) return '';
  const date = todayKey();
  const now = nowHHMM();
  return `<h3 class="sec">${t('Medicación de hoy')}</h3>
    ${meds.map((m) => {
      const taken = S.dailyMedTaken(date, m.id);
      const late = !taken && m.time && m.time <= now;
      const when = taken ? t('Tomada a las {time}', { time: esc(fmtTime(taken.at)) }) : m.time ? `${late ? `${t('Pendiente')} · ` : ''}${esc(m.time)}` : t('Sin hora');
      return `<button type="button" class="list-item daily-med ${taken ? 'taken' : ''} ${late ? 'late' : ''}" data-dailymed="${m.id}" style="width:100%;font:inherit;text-align:left">
        <div><div>${esc(m.name)} <span class="meta">${esc(m.dose)}</span></div>
          <div class="meta when">${when}</div></div>
        <span class="check" aria-hidden="true">${taken ? '✓' : ''}</span></button>`;
    }).join('')}`;
}
function mountDailyMeds(root) {
  root.querySelectorAll('[data-dailymed]').forEach((b) => b.addEventListener('click', () => {
    const on = S.toggleDailyMed(todayKey(), b.dataset.dailymed);
    toast(t(on ? 'Marcada como tomada' : 'Desmarcada'));
    render();
  }));
}

// ---------- cierre ----------
function closeView(epId) {
  const ep = S.getEpisode(epId);
  if (!ep) return missing();
  const answered = S.episodeValues(ep, 'closing');
  const ms = S.activeMetrics('closing').filter((m) => answered[m.id] === undefined); // lo ya respondido no se repite
  return {
    html: `
      <h1>${t('Cerrar episodio')}</h1>
      <p class="muted">${t('Empezó {when}', { when: esc(fmtDateTime(ep.startedAt)) })}.</p>
      <form>
        <div class="card form-card">
          <div class="field"><div class="label">${t('¿Qué ha sido?')}</div>${kindPicker(ep.kind)}</div>
          <div class="field"><label for="end">${t('¿Cuándo terminó?')}</label>
            <input id="end" type="datetime-local" value="${toLocalInput()}"></div>
        </div>
        ${ms.length ? `<div class="card form-card">${metricFields(ms)}</div>` : ''}
        <div class="actions-bar">
          <a class="btn ghost" href="#/">${t('Cancelar')}</a>
          <button class="btn primary" type="submit">${t('Cerrar episodio')}</button>
        </div>
      </form>`,
    mount(root) {
      root.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const end = pickedTime(root.querySelector('#end'));
        if (end < ep.startedAt) return toast(t('El final no puede ser anterior al inicio'));
        S.setEpisodeKind(epId, pickedKind(root));
        S.closeEpisode(epId, readMetricValues(root), end);
        toast(t('Episodio cerrado. Cuídate.'));
        go('#/');
      });
    },
  };
}

// ---------- detalle de un episodio ----------
function episodeView(epId) {
  const ep = S.getEpisode(epId);
  if (!ep) return missing();
  const del = (attr, id, label) => `<button class="icon-btn" ${attr}="${id}" aria-label="${esc(t(label))}" style="float:right">✕</button>`;
  const items = [
    ...ep.entries.map((e) => ({ at: e.at, html: `<strong>${esc(phaseName(e.phase))}</strong><br>${
      Object.entries(e.values).map(([k, v]) => { const m = S.getMetric(k); return `${esc(metricName(m))}: ${formatValue(m, v)}`; }).join(' · ')}` })),
    ...ep.meds.map((m) => ({ at: m.at, html: `<strong>💊 ${esc(m.name)}</strong> ${esc(m.dose)} ${del('data-delmed', m.id, 'Borrar medicación')}` })),
    ...(ep.quickNotes || []).map((n) => ({ at: n.at, html: `<strong>📝 ${t('Nota')}</strong> ${del('data-delnote', n.id, 'Borrar nota')}<br>${esc(n.text)}` })),
    ...ep.checkins.filter((c) => c.doneAt).map((c) => ({ at: c.doneAt, html: `<strong>${t('Control {n}', { n: c.n })}</strong> ${c.skipped ? `<span class="muted">(${t('sin responder')})</span>` : `· ${t('dolor')} ${c.pain}/10 · ${t(c.tookMed ? 'tomó otra medicación' : 'sin más medicación')}`}` })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return {
    html: `
      <p class="eyebrow">${esc(fmtDate(ep.startedAt))}</p>
      <h1>${esc(kindName(ep))}</h1>
      <div class="card form-card">
        <div class="field"><div class="label">${t('Tipo')}</div>${kindPicker(ep.kind)}</div>
        <div class="field"><label for="st">${t('Empezó')}</label><input id="st" type="datetime-local" value="${toLocalInput(ep.startedAt)}"></div>
        <div class="field"><label for="en">${t('Terminó')}</label><input id="en" type="datetime-local" value="${ep.endedAt ? toLocalInput(ep.endedAt) : ''}">
          ${ep.endedAt ? '' : `<div class="hint">${t('Episodio abierto.')}</div>`}</div>
        <button class="btn" data-do="times">${t('Guardar horas')}</button>
      </div>
      <h2>${t('Registro')}</h2>
      <div class="card">${items.length ? `<ul class="timeline">${items.map((i) => `<li><div class="when">${esc(fmtDateTime(i.at))}</div>${i.html}</li>`).join('')}</ul>` : `<p class="muted">${t('Sin datos.')}</p>`}</div>
      ${ep.endedAt ? '' : `<a class="btn" href="#/episodio/${ep.id}/fase/during">${t('Añadir síntomas')}</a>`}
      <a class="btn" href="#/episodio/${ep.id}/medicacion">${t('Añadir medicación')}</a>
      <a class="btn" href="#/episodio/${ep.id}/nota">${t('Añadir nota')}</a>
      <button class="btn danger" data-do="delete">${t('Borrar episodio')}</button>`,
    mount(root) {
      root.querySelector('.kind-pick').addEventListener('kindchange', () => {
        S.setEpisodeKind(epId, pickedKind(root));
        toast(`${t('Tipo')}: ${kindText(pickedKind(root))}`);
        render();
      });
      root.querySelector('[data-do=times]').addEventListener('click', () => {
        const st = fromLocalInput(root.querySelector('#st').value);
        const en = fromLocalInput(root.querySelector('#en').value);
        if (!st) return toast(t('Falta el inicio'));
        if (en && en < st) return toast(t('El final no puede ser anterior al inicio'));
        S.updateEpisodeTimes(epId, { startedAt: st, endedAt: en });
        toast(t('Horas guardadas'));
        render();
      });
      const sure = `<p>${t('¿Seguro?')}</p>`;
      root.querySelectorAll('[data-delmed]').forEach((b) => b.addEventListener('click', async () => {
        if (await confirmModal(t('Borrar medicación'), sure, t('Borrar'), 'danger')) { S.deleteMed(epId, b.dataset.delmed); render(); }
      }));
      root.querySelectorAll('[data-delnote]').forEach((b) => b.addEventListener('click', async () => {
        if (await confirmModal(t('Borrar nota'), sure, t('Borrar'), 'danger')) { S.deleteNote(epId, b.dataset.delnote); render(); }
      }));
      root.querySelector('[data-do=delete]').addEventListener('click', async () => {
        if (await confirmModal(t('Borrar episodio'), `<p>${t('Se borrará este episodio y todo su registro. No se puede deshacer.')}</p>`, t('Borrar'), 'danger')) {
          S.deleteEpisode(epId);
          toast(t('Episodio borrado'));
          go('#/historial');
        }
      });
    },
  };
}

// ---------- episodio pasado ----------
function pastView() {
  const section = (p, open) => {
    const ms = S.activeMetrics(p);
    return `<details class="section" data-phase="${p}" ${open ? 'open' : ''}><summary>${esc(phaseName(p))}</summary>
      <div class="body">${ms.length ? metricFields(ms) : `<p class="muted">${t('Sin métricas activas.')}</p>`}</div></details>`;
  };
  const medRow = () => `<div class="med-row">
      <input type="text" list="medlist" placeholder="${esc(t('Medicamento'))}" data-k="name">
      <input type="text" placeholder="${esc(t('Dosis'))}" data-k="dose">
      <input type="datetime-local" data-k="at" aria-label="${esc(t('Hora de la toma'))}"></div>`;
  const catalog = S.getData().medications;
  return {
    html: `
      <h1>${t('Registrar uno pasado')}</h1>
      <form>
        <div class="card form-card">
          <div class="field"><div class="label">${t('¿Qué fue?')}</div>${kindPicker()}</div>
          <div class="field"><label for="ps">${t('Empezó')}</label><input id="ps" type="datetime-local"></div>
          <div class="field"><label for="pe">${t('Terminó')}</label><input id="pe" type="datetime-local"></div>
        </div>
        ${section('early', true)}${section('during', true)}${section('closing')}
        <details class="section" open><summary>${t('Medicación')}</summary><div class="body">
          <datalist id="medlist">${catalog.map((m) => `<option value="${esc(m.name)}">`).join('')}</datalist>
          <div data-meds>${medRow()}</div>
          <button type="button" class="btn ghost" data-do="addmed">${t('+ Otra medicación')}</button>
          <p class="hint muted small">${t('Si no pones hora, se usa la de inicio.')}</p>
        </div></details>
        <button class="btn primary" type="submit">${t('Guardar episodio')}</button>
        <a class="btn ghost" href="#/">${t('Cancelar')}</a>
      </form>`,
    mount(root) {
      root.querySelector('[data-do=addmed]').addEventListener('click', () => {
        root.querySelector('[data-meds]').insertAdjacentHTML('beforeend', medRow());
      });
      root.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const startedAt = fromLocalInput(root.querySelector('#ps').value);
        const endedAt = fromLocalInput(root.querySelector('#pe').value);
        if (!startedAt || !endedAt) { root.querySelector(startedAt ? '#pe' : '#ps').focus(); return toast(t('Indica cuándo empezó y cuándo terminó')); }
        if (endedAt < startedAt) return toast(t('El final no puede ser anterior al inicio'));
        const phaseValues = {};
        root.querySelectorAll('details[data-phase]').forEach((sec) => { phaseValues[sec.dataset.phase] = readMetricValues(sec); });
        const meds = [...root.querySelectorAll('.med-row')].map((row) => ({
          name: row.querySelector('[data-k=name]').value,
          dose: row.querySelector('[data-k=dose]').value,
          at: fromLocalInput(row.querySelector('[data-k=at]').value),
        }));
        const near = S.recentEpisode(startedAt) || S.recentEpisode(endedAt);
        const ep = S.addPastEpisode({ kind: pickedKind(root), startedAt, endedAt, phaseValues, meds });
        if (near) {
          const range = `<strong>${esc(fmtDateTime(near.startedAt))}</strong>${near.endedAt ? ` – ${esc(fmtDateTime(near.endedAt))}` : ''}`;
          const same = await modal({
            title: t('¿Es el mismo episodio?'),
            html: `<p>${t('Hay otro episodio cerca: {range}.', { range })}</p>`,
            buttons: [{ label: t('Es otro distinto'), value: false, cls: 'primary' }, { label: t('Es el mismo: unirlos'), value: true }],
          });
          if (same) { S.mergeEpisodes(near.id, ep.id); toast(t('Episodios unidos')); return go(`#/episodio/${near.id}`); }
        }
        toast(t('Episodio guardado'));
        go(`#/episodio/${ep.id}`);
      });
    },
  };
}

// ---------- diario de factores ----------
function dailyView(fecha) {
  const date = fecha || todayKey();
  const log = S.getDailyLog(date);
  const ms = S.activeMetrics('daily');
  return {
    html: `
      <h1>${t('Tu día')}</h1>
      <p class="muted small">${t('Cómo ha ido el día, aunque no te haya dolido. Ayuda a ver qué influye en tus dolores. Hay uno por día: si vuelves, lo editas.')}</p>
      <form>
        <div class="card form-card">
          <div class="field"><label for="dd">${t('Día')}</label><input id="dd" type="date" value="${esc(date)}" max="${todayKey()}"></div>
          ${ms.length ? metricFields(ms, log?.values, { boolLabel: 'Marca lo que aplique' }) : `<p class="muted">${t('No hay métricas diarias activas.')}</p>`}
        </div>
        <div class="actions-bar">
          <a class="btn ghost" href="#/">${t('Cancelar')}</a>
          <button class="btn primary" type="submit">${t('Guardar')}</button>
        </div>
      </form>`,
    mount(root) {
      root.querySelector('#dd').addEventListener('change', (e) => go(`#/diario?fecha=${e.target.value}`));
      root.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        S.saveDailyLog(date, readMetricValues(root));
        toast(t('Guardado'));
        go('#/');
      });
    },
  };
}

// ---------- historial (básico; gráficos en la fase 3) ----------
function historyView() {
  const eps = S.episodes();
  const logs = S.getData().dailyLogs.length;
  const days = S.painDays();
  const now = new Date();
  const rows = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const st = monthStats(days, d.getFullYear(), d.getMonth());
    return `<tr><td>${esc(fmtMonth(d))}</td><td>${st.pain}</td><td>${st.migraine}</td></tr>`;
  }).join('');
  const counts = t('{n} registros · {d} días anotados en «Tu día»', { n: eps.length, d: logs });
  return {
    html: `
      <h1>${t('Historial')}</h1>
      <div class="card">
        <h3>${t('Días con dolor por mes')}</h3>
        <table class="months"><thead><tr><th></th><th>${t('Con dolor')}</th><th>${t('Migraña')}</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="small muted" style="margin:10px 0 0">${t('«Con dolor» cuenta los días con migraña o dolor de cabeza. Un episodio cuenta en cada día que toca.')}</p>
      </div>
      <div class="sec-head"><h3 class="sec">${t('Registros')}</h3><a href="#/pasado">${t('+ Uno pasado')}</a></div>
      <p class="muted small">${counts}</p>
      ${eps.length ? eps.map(episodeListItem).join('') : `<div class="card empty-card">${t('Aún no hay registros.')}</div>`}`,
  };
}

// ---------- ajustes ----------
function settingsView() {
  const d = S.getData();
  const st = d.settings;
  const lang = st.lang || 'auto';
  const metricItem = (m, i) => `<div class="list-item">
      <div><div>${esc(metricName(m))} ${m.active ? '' : `<span class="tag">${t('oculta')}</span>`}</div>
        <div class="meta">${esc(t(S.METRIC_TYPES[m.type]))} · ${m.phases.map((p) => esc(phaseName(p))).join(', ')}</div></div>
      <div class="actions">
        <button class="icon-btn" data-up="${m.id}" aria-label="${esc(t('Subir'))}" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon-btn" data-down="${m.id}" aria-label="${esc(t('Bajar'))}" ${i === d.metrics.length - 1 ? 'disabled' : ''}>↓</button>
        <a class="icon-btn" href="#/metrica/${m.id}" aria-label="${esc(t('Editar'))}" style="display:grid;place-items:center;text-decoration:none">✎</a>
      </div></div>`;
  return {
    html: `
      <h1>${t('Ajustes')}</h1>
      <h2>${t('Idioma')}</h2>
      <div class="card checks">
        <label><input type="radio" name="lang" value="auto" ${lang === 'auto' ? 'checked' : ''}> ${t('Automático (el del iPhone)')}</label>
        <label><input type="radio" name="lang" value="en" ${lang === 'en' ? 'checked' : ''}> English</label>
        <label><input type="radio" name="lang" value="es" ${lang === 'es' ? 'checked' : ''}> Español</label>
      </div>

      <h2>${t('Métricas')}</h2>
      ${d.metrics.map(metricItem).join('')}
      <a class="btn primary" href="#/metrica/nueva">${t('+ Añadir métrica')}</a>

      <h2>${t('Medicación habitual')}</h2>
      ${d.medications.length ? d.medications.map((m) => `<div class="list-item"><div>${esc(m.name)} <span class="meta">${esc(m.dose)}</span></div>
        <div class="actions"><button class="icon-btn" data-delmed="${m.id}" aria-label="${esc(t('Quitar'))}">✕</button></div></div>`).join('') : `<p class="muted small">${t('Se añade sola cuando registras una medicación nueva.')}</p>`}
      <form data-form="med" class="med-row">
        <input type="text" name="name" placeholder="${esc(t('Medicamento'))}">
        <input type="text" name="dose" placeholder="${esc(t('Dosis habitual'))}">
        <button class="btn" type="submit" style="grid-column:1/-1;margin:0">${t('Añadir')}</button>
      </form>

      <h2>${t('Medicación diaria')}</h2>
      <p class="small muted">${t('Medicación de cada día (por ejemplo, preventiva). Aparece en la pantalla de inicio para marcarla y te avisa a su hora.')}</p>
      ${d.dailyMeds.map((m) => `<div class="list-item"><div>${esc(m.name)} <span class="meta">${esc(m.dose)}</span>
        <div class="meta">${m.time ? esc(m.time) : t('Sin hora')}</div></div>
        <div class="actions"><button class="icon-btn" data-deldaily="${m.id}" aria-label="${esc(t('Quitar'))}">✕</button></div></div>`).join('')}
      <form data-form="daily" class="med-row">
        <input type="text" name="name" placeholder="${esc(t('Medicamento'))}">
        <input type="text" name="dose" placeholder="${esc(t('Dosis'))}">
        <input type="time" name="time" aria-label="${esc(t('Hora'))}" style="grid-column:1/-1">
        <button class="btn" type="submit" style="grid-column:1/-1;margin:0">${t('Añadir medicación diaria')}</button>
      </form>

      <h2>${t('Al empezar un episodio')}</h2>
      <div class="card checks">
        <label><input type="radio" name="startMode" value="full" ${st.startMode !== 'quick' ? 'checked' : ''}> ${t('Completo: señales tempranas y todos los síntomas')}</label>
        <label><input type="radio" name="startMode" value="quick" ${st.startMode === 'quick' ? 'checked' : ''}> ${t('Rápido: solo lugar e intensidad (el resto, después)')}</label>
      </div>

      <h2>${t('Controles tras la medicación')}</h2>
      <form data-form="settings" class="card">
        <div class="field"><label for="c1">${t('Control 1: horas después de la primera medicación')}</label>
          <input id="c1" type="number" inputmode="decimal" step="0.25" min="0.25" value="${st.checkin1Minutes / 60}"></div>
        <div class="field"><label for="c2">${t('Control 2: horas después del control 1')}</label>
          <input id="c2" type="number" inputmode="decimal" step="0.25" min="0.25" value="${st.checkin2Minutes / 60}"></div>
        <div class="field"><label for="nw">${t('Preguntar «¿es uno nuevo?» si el anterior fue hace menos de (días)')}</label>
          <input id="nw" type="number" inputmode="numeric" step="1" min="0" value="${st.newEpisodeWindowDays}"></div>
        <div class="field"><label for="cr">${t('Avisar para cerrar un episodio abierto tras (horas)')}</label>
          <input id="cr" type="number" inputmode="numeric" step="1" min="1" value="${st.closeReminderHours}"></div>
        <button class="btn" type="submit">${t('Guardar')}</button>
      </form>

      <h2>${t('Notificaciones')}</h2>
      <div class="card">
        <p class="small" data-notify-status></p>
        <button class="btn" data-do="notify" hidden>${t('Activar notificaciones')}</button>
        <button class="btn ghost" data-do="notify-test" hidden>${t('Probar notificación')}</button>
      </div>

      <h2>${t('Copia de seguridad')}</h2>
      <div class="card">
        <p class="small">${t('Tus datos solo están en este dispositivo, dentro de la app. Si borras la app o los datos de Safari, se pierden. Haz una copia de vez en cuando y guárdala en Archivos o iCloud Drive.')}</p>
        <p class="small muted" data-persist></p>
        <button class="btn" data-do="export">${t('Exportar copia (JSON)')}</button>
        <label class="btn ghost" style="margin:0">${t('Importar copia (JSON)')}<input type="file" accept="application/json,.json" hidden data-do="import"></label>
      </div>`,
    mount(root) {
      root.querySelectorAll('[name=lang]').forEach((r) => r.addEventListener('change', () => {
        S.updateSettings({ lang: r.value });
        setLang(r.value);
        render();
        toast(t('Idioma cambiado'));
      }));
      root.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => { S.moveMetric(b.dataset.up, -1); render(); }));
      root.querySelectorAll('[data-down]').forEach((b) => b.addEventListener('click', () => { S.moveMetric(b.dataset.down, 1); render(); }));
      root.querySelectorAll('[data-delmed]').forEach((b) => b.addEventListener('click', () => { S.deleteMedication(b.dataset.delmed); render(); }));
      root.querySelector('[data-form=med]').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target;
        if (!f.name.value.trim()) return toast(t('Escribe el medicamento'));
        S.saveMedication({ name: f.name.value.trim(), dose: f.dose.value.trim() });
        render();
      });
      root.querySelectorAll('[data-deldaily]').forEach((b) => b.addEventListener('click', () => { S.deleteDailyMed(b.dataset.deldaily); render(); }));
      root.querySelector('[data-form=daily]').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target;
        if (!f.name.value.trim()) return toast(t('Escribe el medicamento'));
        S.saveDailyMed({ name: f.name.value, dose: f.dose.value, time: f.time.value });
        if (f.time.value) askPermission();
        render();
      });
      root.querySelectorAll('[name=startMode]').forEach((r) => r.addEventListener('change', () => {
        S.updateSettings({ startMode: r.value });
        toast(t(r.value === 'quick' ? 'Inicio rápido activado' : 'Inicio completo activado'));
      }));
      root.querySelector('[data-form=settings]').addEventListener('submit', (e) => {
        e.preventDefault();
        const num = (id) => parseFloat(root.querySelector(id).value);
        const c1 = num('#c1'), c2 = num('#c2'), nw = num('#nw'), cr = num('#cr');
        if ([c1, c2, nw, cr].some((n) => Number.isNaN(n) || n < 0) || c1 <= 0 || c2 <= 0 || cr <= 0) return toast(t('Revisa los valores'));
        S.updateSettings({ checkin1Minutes: Math.round(c1 * 60), checkin2Minutes: Math.round(c2 * 60), newEpisodeWindowDays: nw, closeReminderHours: cr });
        toast(t('Ajustes guardados'));
      });
      root.querySelector('[data-do=export]').addEventListener('click', () => {
        saveFile(`migbuddy-copia-${todayKey()}.json`, S.exportJSON(), 'application/json');
      });
      root.querySelector('[data-do=import]').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const ok = await confirmModal(t('Importar copia'), `<p>${t('Se reemplazarán todos los datos actuales por los de la copia. ¿Seguir?')}</p>`, t('Reemplazar'), 'danger');
        if (!ok) { e.target.value = ''; return; }
        try { S.importJSON(await file.text()); toast(t('Copia importada')); render(); }
        catch (err) { toast(t(err.message || 'No se pudo importar')); }
      });
      const paintNotify = () => {
        const ns = notifySupport();
        root.querySelector('[data-notify-status]').textContent = t({
          granted: 'Activadas. Te avisaré cuando toque un control mientras la app esté abierta o en segundo plano. Con la app cerrada, verás el aviso al abrirla.',
          default: 'Desactivadas. Actívalas para que te avise cuando toque un control.',
          denied: 'Bloqueadas. Para activarlas: Ajustes del iPhone → Notificaciones → MigBuddy.',
          unsupported: 'No disponibles aquí. En iPhone, instala la app en la pantalla de inicio (iOS 16.4 o posterior) y vuelve a esta pantalla.',
        }[ns]);
        root.querySelector('[data-do=notify]').hidden = ns !== 'default';
        root.querySelector('[data-do=notify-test]').hidden = ns !== 'granted';
      };
      paintNotify();
      root.querySelector('[data-do=notify]').addEventListener('click', async () => { await askPermission(); paintNotify(); });
      root.querySelector('[data-do=notify-test]').addEventListener('click', () => {
        showNotification('MigBuddy', { body: t('Así te avisaré cuando toque un control.'), url: '#/', tag: 'test' });
      });
      S.requestPersistence().then((ok) => {
        root.querySelector('[data-persist]').textContent = t(ok
          ? 'Almacenamiento protegido: el sistema no lo borrará por falta de espacio.'
          : 'El sistema no ha confirmado la protección del almacenamiento. Instala la app en la pantalla de inicio y haz copias.');
      });
    },
  };
}

const isList = (type) => type === 'choice' || type === 'multi';

function metricView(id) {
  const isNew = id === 'nueva';
  const m = isNew ? { name: '', type: 'scale', phases: ['during'], unit: '', active: true } : S.getMetric(id);
  if (!m) return notFound();
  return {
    html: `
      <h1>${t(isNew ? 'Nueva métrica' : 'Editar métrica')}</h1>
      <form>
        <div class="field"><label for="mn">${t('Nombre')}</label><input id="mn" type="text" value="${esc(t(m.name))}" placeholder="${esc(t('Ej.: Mareo'))}"></div>
        <div class="field"><label for="mt">${t('Tipo')}</label>
          <select id="mt">${Object.entries(S.METRIC_TYPES).map(([k, v]) => `<option value="${k}" ${k === m.type ? 'selected' : ''}>${esc(t(v))}</option>`).join('')}</select>
          ${isNew ? '' : `<div class="hint">${t('Si cambias el tipo, los valores antiguos se conservan pero pueden verse raros.')}</div>`}</div>
        <div class="field" data-options ${isList(m.type) ? '' : 'hidden'}><label for="mo">${t('Opciones (una por línea)')}</label>
          <textarea id="mo" rows="6" placeholder="${esc(t('Casa'))}&#10;${esc(t('Trabajo'))}">${esc((m.options || []).map((o) => t(o)).join('\n'))}</textarea>
          <div class="checks" style="margin-top:8px"><label><input type="checkbox" id="mother" ${m.allowOther || isNew ? 'checked' : ''}> ${t('Añadir «Otro…» al final para escribir')}</label></div></div>
        <div class="field" data-unit ${m.type === 'number' ? '' : 'hidden'}><label for="mu">${t('Unidad')}</label><input id="mu" type="text" value="${esc(m.unit)}" placeholder="${esc(t('Ej.: h, vasos, mg'))}"></div>
        <div class="field checks"><div class="label">${t('¿Dónde se pregunta?')}</div>
          ${Object.keys(S.PHASES).map((k) => `<label><input type="checkbox" name="ph" value="${k}" ${m.phases.includes(k) ? 'checked' : ''}> ${esc(phaseName(k))}</label>`).join('')}</div>
        <div class="field checks"><label><input type="checkbox" id="ma" ${m.active ? 'checked' : ''}> ${t('Activa (si la desactivas, no se pregunta pero se guarda su historial)')}</label></div>
        <button class="btn primary" type="submit">${t('Guardar')}</button>
        ${isNew ? '' : `<button class="btn danger" type="button" data-do="delete">${t('Borrar métrica')}</button>`}
        <a class="btn ghost" href="#/ajustes">${t('Cancelar')}</a>
      </form>`,
    mount(root) {
      root.querySelector('#mt').addEventListener('change', (e) => {
        root.querySelector('[data-unit]').hidden = e.target.value !== 'number';
        root.querySelector('[data-options]').hidden = !isList(e.target.value);
      });
      root.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const phases = [...root.querySelectorAll('[name=ph]:checked')].map((c) => c.value);
        if (!root.querySelector('#mn').value.trim()) return toast(t('Escribe un nombre'));
        if (!phases.length) return toast(t('Elige al menos una fase'));
        const type = root.querySelector('#mt').value;
        // Lo que se ve traducido se guarda con su valor original (así no cambian los datos al cambiar de idioma).
        const original = (line) => (m.options || []).find((o) => t(o) === line) ?? line;
        const options = [...new Set(root.querySelector('#mo').value.split('\n').map((o) => original(o.trim())).filter(Boolean))];
        const typedName = root.querySelector('#mn').value.trim();
        if (isList(type) && options.length < 2) return toast(t('Escribe al menos dos opciones'));
        S.saveMetric({
          ...m,
          id: isNew ? undefined : m.id,
          name: !isNew && typedName === t(m.name) ? m.name : typedName,
          type, phases,
          options: isList(type) ? options : undefined,
          allowOther: isList(type) ? root.querySelector('#mother').checked : undefined,
          unit: type === 'number' ? root.querySelector('#mu').value.trim() : '',
          active: root.querySelector('#ma').checked,
        });
        toast(t('Métrica guardada'));
        go('#/ajustes');
      });
      root.querySelector('[data-do=delete]')?.addEventListener('click', async () => {
        const ok = await confirmModal(t('Borrar métrica'), `<p>${t('Dejará de preguntarse. Los valores ya registrados se conservan en el historial. Si solo quieres ocultarla, desmárcala como activa.')}</p>`, t('Borrar'), 'danger');
        if (ok) { S.deleteMetric(m.id); toast(t('Métrica borrada')); go('#/ajustes'); }
      });
    },
  };
}

// ---------- refresco de contadores ----------
function tick() {
  const now = Date.now();
  app.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmtDuration(now - new Date(el.dataset.since).getTime()); });
  let becameDue = false;
  app.querySelectorAll('[data-until]').forEach((el) => {
    const ms = new Date(el.dataset.until).getTime() - now;
    if (ms <= 0) becameDue = true;
    el.textContent = fmtDuration(ms);
  });
  // Si un control vence con la pantalla de inicio abierta, la redibujamos para mostrar el aviso.
  if (becameDue && !parseRoute().parts.length) render();
}
setInterval(tick, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !parseRoute().parts.length) render(); });

// ---------- aviso de controles ----------
// Programa un temporizador para el próximo control mientras la app esté viva.
const notified = new Set();
let notifyTimers = [];
function scheduleNotices() {
  notifyTimers.forEach(clearTimeout);
  notifyTimers = [];
  const later = (ms, fn) => notifyTimers.push(setTimeout(fn, Math.max(0, Math.min(ms, 2 ** 31 - 1))));
  // Control pendiente del episodio abierto.
  const ep = S.openEpisode();
  const ck = S.pendingCheckin(ep);
  if (ck) later(new Date(ck.dueAt).getTime() - Date.now(), () => checkinDue(ep, ck));
  // Medicación diaria de hoy aún sin marcar (solo las que vencen a partir de ahora).
  const date = todayKey();
  for (const m of S.getData().dailyMeds) {
    if (!m.time || S.dailyMedTaken(date, m.id)) continue;
    const [h, min] = m.time.split(':').map(Number);
    const due = new Date(); due.setHours(h, min, 0, 0);
    const ms = due.getTime() - Date.now();
    if (ms >= 0) later(ms, () => dailyMedDue(m, date));
  }
  // Pasada la medianoche, vuelve a programar los avisos del nuevo día.
  const midnight = new Date(); midnight.setHours(24, 0, 5, 0);
  later(midnight.getTime() - Date.now(), () => { scheduleNotices(); if (!parseRoute().parts.length) render(); });
}
function dailyMedDue(m, date) {
  const key = `${date}:${m.id}`;
  if (notified.has(key) || S.dailyMedTaken(date, m.id)) return;
  notified.add(key);
  if (!document.hidden && !parseRoute().parts.length) render(); // marca «Pendiente» en inicio
  const title = t('Toca tu {name}', { name: m.name });
  showNotification(title, { body: `${m.dose ? m.dose + ' · ' : ''}${t('Abre MigBuddy para marcarla.')}`, url: '#/', tag: key });
  if (!document.hidden) toast(title);
}
function checkinDue(ep, ck) {
  if (notified.has(ck.id)) return;
  notified.add(ck.id);
  const url = `#/episodio/${ep.id}/control/${ck.id}`;
  // App a la vista en la pantalla de inicio: basta con el aviso grande.
  if (!document.hidden && !parseRoute().parts.length) return render();
  const title = t('Toca el control {n}', { n: ck.n });
  showNotification(title, { body: t('¿Cómo te encuentras? Toca para responder.'), url, tag: ck.id });
  if (!document.hidden) toast(title);
}
S.onChange(scheduleNotices);

// ---------- arranque ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // updateViaCache: 'none' → comprueba sw.js sin caché. Al activarse una versión nueva, recarga una vez.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then((reg) => document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); }))
    .catch((e) => console.warn('Service worker no registrado', e));
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
}
render();
scheduleNotices();
