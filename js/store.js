// Almacenamiento local de MigBuddy.
// Todos los datos viven SOLO en este dispositivo (localStorage del navegador).
// El modelo es JSON plano y versionado para poder migrarlo después (p. ej. a Expo).

const STORAGE_KEY = 'migbuddy:data';
export const SCHEMA_VERSION = 1;

export const PHASES = {
  early: 'Señales tempranas',
  during: 'Durante el episodio',
  closing: 'Cierre',
  daily: 'Tu día',
};

// Tipo de episodio (ataque). Además de estos, se puede escribir uno propio («Otro»):
// en ese caso el tipo guardado es el texto escrito y se ofrece en adelante.
export const KINDS = {
  unknown: 'No lo sé aún',
  migraine: 'Migraña',
  tension: 'Cefalea tensional',
  cluster: 'Cefalea en racimos',
  prodrome: 'Pródromo',
  postdrome: 'Postdromo',
};
// Nombres de tipos antiguos o que ya no se ofrecen en la lista.
const OLD_KINDS = { headache: 'Dolor de cabeza' };
// Fases de la migraña sin dolor de cabeza: no cuentan como día de dolor.
export const NO_PAIN_KINDS = ['prodrome', 'postdrome'];
export const kindLabel = (k) => KINDS[k] || OLD_KINDS[k] || k || KINDS.unknown;

export const METRIC_TYPES = {
  scale: 'Escala 1-10',
  boolean: 'Sí / No',
  number: 'Número',
  text: 'Texto',
  time: 'Hora',
  choice: 'Opciones (elegir una)',
  multi: 'Opciones (elegir varias)',
};

// ---------- utilidades ----------
export function uid(prefix = 'id') {
  const rnd = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
  return `${prefix}_${rnd.replace(/-/g, '').slice(0, 12)}`;
}
export const nowISO = () => new Date().toISOString();
const MIN = 60 * 1000;

// ---------- valores por defecto ----------
// En las listas, lo escrito en «Otro» se guarda tal cual: todo valor que no esté
// en `options` cuenta como «Otro» al agrupar o graficar.
const LUGARES = ['Casa', 'Trabajo', 'Transporte', 'Calle', 'Restaurante o bar', 'Casa de otra persona'];
const ZONAS = ['Frente', 'Sien izquierda', 'Sien derecha', 'Detrás del ojo izquierdo', 'Detrás del ojo derecho',
  'Lado izquierdo', 'Lado derecho', 'Nuca', 'Cuello', 'Toda la cabeza'];
const MAS_SINTOMAS = ['Dolor pulsátil', 'Empeora al moverme', 'Dolor de cuello', 'Congestión nasal', 'Ojos llorosos',
  'Escalofríos', 'Cuero cabelludo sensible', 'Dificultad para concentrarme', 'Irritabilidad'];
const DESENCADENANTES = ['No lo sé', 'Estrés', 'Ansiedad', 'Falta de sueño', 'Dormir de más', 'Sueño interrumpido',
  'Saltarme una comida', 'Poca agua', 'Alcohol', 'Mucha cafeína', 'Poca cafeína', 'Cambio de tiempo', 'Tormenta',
  'Humedad alta', 'Calor', 'Luz intensa o pantallas', 'Ruido', 'Olores fuertes', 'Esfuerzo físico', 'Viaje',
  'Regla', 'Dolor de cuello', 'Mala postura'];
const PRODROMO = ['No lo noté venir', 'Debilidad', 'Cansancio o dolores', 'Rigidez muscular', 'Irritabilidad',
  'Cambios de humor', 'Antojos de comida', 'Dificultad para concentrarme', 'Orinar más', 'Dolor de cabeza leve'];
const REGLA = ['No', 'No, pero me va a venir pronto', 'Sí'];
const ALIVIO = ['Nada me alivió', 'Descansar a oscuras', 'Dormir', 'Frío o hielo', 'Calor', 'Ducha caliente', 'Ducha fría',
  'Beber agua', 'Comer', 'Cafeína', 'Masaje', 'Respiración o meditación', 'Quedarme en casa'];
const AFECTACION = ['No me afectó', 'Falté al trabajo', 'Rendí menos en el trabajo', 'Falté a clase', 'Cancelé planes',
  'Rendí menos en casa', 'Menos tiempo con la familia', 'No pude dormirme', 'Me despertó', 'Sin pantallas',
  'Me costó pensar'];

function defaultMetrics() {
  const m = (id, name, type, phases, extra = {}) => ({ id, name, type, phases, active: true, unit: '', ...extra });
  return [
    m('m_lugar', 'Lugar', 'choice', ['early'], { options: [...LUGARES], allowOther: true }),
    m('m_aura', 'Aura', 'boolean', ['early']),
    m('m_bostezos', 'Bostezos', 'boolean', ['early']),
    m('m_cuello', 'Cuello rígido', 'boolean', ['early']),
    m('m_palabras', 'Anomia', 'scale', ['early', 'during', 'closing', 'daily'], { hint: 'No me salen las palabras, no sé cómo se llaman las cosas' }),
    m('m_intensidad', 'Intensidad del dolor', 'scale', ['during']),
    m('m_zona', 'Zona del dolor', 'multi', ['during'], { options: [...ZONAS], allowOther: true }),
    m('m_nauseas', 'Náuseas', 'boolean', ['during']),
    m('m_luz', 'Sensibilidad a la luz', 'boolean', ['during']),
    m('m_ruido', 'Sensibilidad al ruido', 'boolean', ['during']),
    m('m_olores', 'Sensibilidad a los olores', 'boolean', ['during']),
    m('m_vomitos', 'Vómitos', 'boolean', ['during']),
    m('m_mareo', 'Mareo o vértigo', 'boolean', ['during']),
    m('m_vision', 'Visión borrosa', 'boolean', ['early', 'during']),
    m('m_hormigueo', 'Hormigueo o entumecimiento', 'boolean', ['early', 'during']),
    m('m_cansancio', 'Cansancio', 'scale', ['early', 'closing']),
    m('m_mas_sintomas', 'Otros síntomas', 'multi', ['during'], { options: [...MAS_SINTOMAS], allowOther: true }),
    m('m_desencadenantes', 'Posibles desencadenantes', 'multi', ['early'], { options: [...DESENCADENANTES], allowOther: true }),
    m('m_prodromo', 'Señales previas', 'multi', ['early'], { options: [...PRODROMO], allowOther: true }),
    m('m_regla_ep', 'Regla', 'choice', ['during'], { options: [...REGLA] }),
    m('m_alivio', 'Qué he probado para aliviarlo', 'multi', ['closing'], { options: [...ALIVIO], allowOther: true }),
    m('m_afectacion', 'Cómo ha afectado a mis actividades', 'multi', ['closing'], { options: [...AFECTACION], allowOther: true }),
    m('m_niebla', 'Niebla mental', 'scale', ['during', 'closing']),
    m('m_eficacia', 'Eficacia de la medicación', 'scale', ['closing']),
    m('m_notas', 'Notas', 'text', ['closing']),
    m('m_sueno', 'Horas de sueño', 'number', ['daily'], { unit: 'h' }),
    m('m_estres', 'Estrés', 'scale', ['daily']),
    m('m_agua', 'Agua', 'number', ['daily'], { unit: 'vasos' }),
    m('m_cafeina', 'Cafeína', 'number', ['daily'], { unit: 'tazas' }),
    m('m_comida', 'Me salté una comida', 'boolean', ['daily']),
    m('m_regla', 'Menstruación', 'boolean', ['daily'], { active: false }),
  ];
}

function defaultData() {
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: nowISO(),
    metrics: defaultMetrics(),
    seededMetrics: defaultMetrics().map((x) => x.id),
    medications: [], // catálogo: { id, name, dose }
    settings: {
      checkin1Minutes: 120,     // control 1: tras la primera medicación
      checkin2Minutes: 180,     // control 2: tras el control 1
      newEpisodeWindowDays: 3,  // preguntar «¿es uno nuevo?» si el anterior es más reciente
      closeReminderHours: 12,   // avisar para cerrar un episodio abierto
      startMode: 'full',        // 'full': todas las señales y síntomas · 'quick': solo lugar e intensidad
      lang: 'auto',             // idioma: 'auto' (el del dispositivo), 'en' o 'es'
    },
    episodes: [],
    dailyLogs: [],
    dailyMeds: [],    // medicación diaria/preventiva: { id, name, dose, time: 'HH:MM' }
    dailyMedLog: [],  // tomas marcadas: { id, date: 'YYYY-MM-DD', medId, at }
  };
}

// ---------- carga, guardado y migraciones ----------
function migrate(data) {
  // Aquí irán las migraciones cuando cambie SCHEMA_VERSION.
  if (!data.schemaVersion) data.schemaVersion = 1;
  data.metrics ??= defaultMetrics();
  data.medications ??= [];
  data.settings = { ...defaultData().settings, ...(data.settings || {}) };
  data.episodes ??= [];
  data.dailyLogs ??= [];
  data.dailyMeds ??= [];
  data.dailyMedLog ??= [];
  data.customKinds ??= [];
  data.episodes.forEach((e) => { e.quickNotes ??= []; e.kind ??= 'migraine'; });
  // Renombra métricas por defecto que el usuario no haya personalizado.
  const renames = {
    m_palabras: ['Me cuesta encontrar las palabras', 'Anomia'],
    m_niebla: ['Niebla mental / cabeza espesa', 'Niebla mental'],
    m_luz: ['Sensibilidad a luz o ruido', 'Sensibilidad a la luz'],
  };
  for (const [id, [oldName, newName]] of Object.entries(renames)) {
    const metric = data.metrics.find((x) => x.id === id);
    if (metric && metric.name === oldName) metric.name = newName;
  }
  // Listas con campo «Otro» para escribir (mejor para agrupar y graficar).
  const lugar = data.metrics.find((x) => x.id === 'm_lugar');
  if (lugar?.options?.includes('Otro') && lugar.allowOther === undefined) {
    lugar.options = lugar.options.filter((o) => o !== 'Otro');
    lugar.allowOther = true;
  }
  const zona = data.metrics.find((x) => x.id === 'm_zona');
  if (zona && zona.type === 'text' && zona.name === 'Zona del dolor') {
    Object.assign(zona, { type: 'multi', options: [...ZONAS], allowOther: true });
  }
  // Métricas por defecto añadidas en versiones nuevas. Cada una se añade una sola vez:
  // si luego la borras, no se vuelve a crear.
  data.seededMetrics ??= data.metrics.map((x) => x.id).concat(data.ruidoAdded ? ['m_ruido'] : []);
  const anomia = data.metrics.find((x) => x.id === 'm_palabras');
  if (anomia && !data.seededMetrics.includes('m_palabras:fases')) {
    for (const p of ['early', 'during', 'closing', 'daily']) if (!anomia.phases.includes(p)) anomia.phases.push(p);
    anomia.hint ??= 'No me salen las palabras, no sé cómo se llaman las cosas';
    data.seededMetrics.push('m_palabras:fases');
  }
  delete data.ruidoAdded;
  const after = (ref) => (list) => { const i = list.findIndex((x) => x.id === ref); return i >= 0 ? i + 1 : list.length; };
  const additions = [
    ['m_ruido', after('m_luz')],
    ['m_lugar', () => 0], // la primera
    ['m_olores', after('m_ruido')],
    ['m_vomitos', after('m_olores')],
    ['m_mareo', after('m_vomitos')],
    ['m_vision', after('m_mareo')],
    ['m_hormigueo', after('m_vision')],
    ['m_cansancio', after('m_hormigueo')],
    ['m_mas_sintomas', after('m_cansancio')],
    ['m_desencadenantes', after('m_mas_sintomas')],
    ['m_prodromo', after('m_desencadenantes')],
    ['m_regla_ep', after('m_prodromo')],
    ['m_alivio', after('m_regla_ep')],
    ['m_afectacion', after('m_alivio')],
  ];
  for (const [id, position] of additions) {
    if (data.seededMetrics.includes(id)) continue;
    if (!data.metrics.some((x) => x.id === id)) {
      data.metrics.splice(position(data.metrics), 0, defaultMetrics().find((x) => x.id === id));
    }
    data.seededMetrics.push(id);
  }
  return data;
}

let data = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) {
    console.error('No se pudieron leer los datos', e);
  }
  return defaultData();
}

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); }

function save() {
  data.updatedAt = nowISO();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  listeners.forEach((fn) => fn());
}

export function getData() { return data; }
export function getSettings() { return data.settings; }

export function updateSettings(patch) {
  Object.assign(data.settings, patch);
  save();
}

// Pide al navegador que no borre los datos por falta de espacio.
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* sin soporte */ }
  return false;
}

// ---------- métricas ----------
export function activeMetrics(phase) {
  return data.metrics.filter((m) => m.active && m.phases.includes(phase));
}
export function getMetric(id) { return data.metrics.find((m) => m.id === id); }

export function saveMetric(metric) {
  const i = data.metrics.findIndex((m) => m.id === metric.id);
  if (i >= 0) data.metrics[i] = metric;
  else data.metrics.push({ ...metric, id: metric.id || uid('m') });
  save();
}
export function deleteMetric(id) {
  // Los valores ya registrados se conservan en el historial.
  data.metrics = data.metrics.filter((m) => m.id !== id);
  save();
}
export function moveMetric(id, dir) {
  const i = data.metrics.findIndex((m) => m.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= data.metrics.length) return;
  [data.metrics[i], data.metrics[j]] = [data.metrics[j], data.metrics[i]];
  save();
}

// ---------- catálogo de medicación ----------
export function saveMedication(med) {
  const i = data.medications.findIndex((m) => m.id === med.id);
  if (i >= 0) data.medications[i] = med;
  else data.medications.push({ ...med, id: med.id || uid('med') });
  save();
}
export function deleteMedication(id) {
  data.medications = data.medications.filter((m) => m.id !== id);
  save();
}
function rememberMedication(name, dose) {
  const n = name.trim();
  if (!n) return;
  const found = data.medications.find((m) => m.name.toLowerCase() === n.toLowerCase());
  if (!found) data.medications.push({ id: uid('med'), name: n, dose: dose || '' });
}

// ---------- episodios ----------
const byStartDesc = (a, b) => b.startedAt.localeCompare(a.startedAt);

export function episodes() { return [...data.episodes].sort(byStartDesc); }
export function getEpisode(id) { return data.episodes.find((e) => e.id === id); }
export function openEpisode() { return episodes().find((e) => !e.endedAt) || null; }

// Último episodio cerrado que terminó dentro de la ventana de «¿es uno nuevo?».
export function recentEpisode(refISO = nowISO()) {
  const windowMs = data.settings.newEpisodeWindowDays * 24 * 60 * MIN;
  const ref = new Date(refISO).getTime();
  return episodes().find((e) => {
    if (!e.endedAt) return false;
    const end = new Date(e.endedAt).getTime();
    const start = new Date(e.startedAt).getTime();
    return Math.abs(ref - end) <= windowMs || Math.abs(ref - start) <= windowMs;
  }) || null;
}

export function startEpisode(kind = 'unknown', at = nowISO()) {
  rememberKind(kind);
  const ep = {
    id: uid('ep'), kind, startedAt: at, endedAt: null, source: 'live',
    entries: [], meds: [], checkins: [], quickNotes: [],
  };
  data.episodes.push(ep);
  save();
  return ep;
}

export function reopenEpisode(id) {
  const ep = getEpisode(id);
  if (!ep) return null;
  ep.endedAt = null;
  ep.reopenedAt = nowISO();
  save();
  return ep;
}

export function addEntry(episodeId, phase, values, at = nowISO()) {
  const ep = getEpisode(episodeId);
  const clean = cleanValues(values);
  if (!ep || !Object.keys(clean).length) return;
  ep.entries.push({ id: uid('en'), at, phase, values: clean });
  save();
}

// Registro paso a paso: una sola entrada por fase que se va completando.
// Los ids de la pantalla se reemplazan (si los dejas vacíos, se borran).
export function saveStepValues(episodeId, phase, values, metricIds) {
  const ep = getEpisode(episodeId);
  if (!ep) return;
  const clean = cleanValues(values);
  let entry = ep.entries.find((e) => e.wizard && e.phase === phase);
  if (!entry) {
    if (!Object.keys(clean).length) return;
    entry = { id: uid('en'), at: nowISO(), phase, values: {}, wizard: true };
    ep.entries.push(entry);
  }
  for (const id of metricIds) delete entry.values[id];
  Object.assign(entry.values, clean);
  if (!Object.keys(entry.values).length) ep.entries = ep.entries.filter((e) => e !== entry);
  save();
}

// Valores de un episodio juntando sus entradas (las más recientes ganan). Con `phase`, solo los de esa fase.
export function episodeValues(ep, phase) {
  const out = {};
  const entries = (ep?.entries || []).filter((e) => !phase || e.phase === phase);
  for (const e of [...entries].sort((a, b) => a.at.localeCompare(b.at))) Object.assign(out, e.values);
  return out;
}

export function addMed(episodeId, { name, dose, at = nowISO(), step = 'extra' }) {
  const ep = getEpisode(episodeId);
  if (!ep || !name?.trim()) return;
  ep.meds.push({ id: uid('md'), at, name: name.trim(), dose: (dose || '').trim(), step });
  rememberMedication(name, dose);
  // Protocolo: el control 1 se programa tras la primera medicación del episodio.
  if (ep.source === 'live' && !ep.endedAt && ep.checkins.length === 0) {
    ep.checkins.push({
      id: uid('ck'), n: 1,
      dueAt: new Date(new Date(at).getTime() + data.settings.checkin1Minutes * MIN).toISOString(),
      doneAt: null,
    });
  }
  save();
}

export function deleteMed(episodeId, medId) {
  const ep = getEpisode(episodeId);
  if (!ep) return;
  ep.meds = ep.meds.filter((m) => m.id !== medId);
  save();
}

export function pendingCheckin(ep) {
  return ep?.checkins.find((c) => !c.doneAt) || null;
}

export function completeCheckin(episodeId, checkinId, { pain, tookMed }) {
  const ep = getEpisode(episodeId);
  const ck = ep?.checkins.find((c) => c.id === checkinId);
  if (!ck) return;
  ck.doneAt = nowISO();
  ck.pain = pain;
  ck.tookMed = !!tookMed;
  // Tras el control 1 se programa el control 2, salvo que ya no haya dolor.
  if (ck.n === 1 && pain > 0) {
    ep.checkins.push({
      id: uid('ck'), n: 2,
      dueAt: new Date(Date.now() + data.settings.checkin2Minutes * MIN).toISOString(),
      doneAt: null,
    });
  }
  save();
}

export function skipCheckin(episodeId, checkinId) {
  const ep = getEpisode(episodeId);
  const ck = ep?.checkins.find((c) => c.id === checkinId);
  if (!ck) return;
  ck.doneAt = nowISO();
  ck.skipped = true;
  save();
}

export function closeEpisode(episodeId, values, at = nowISO()) {
  const ep = getEpisode(episodeId);
  if (!ep) return;
  const clean = cleanValues(values);
  if (Object.keys(clean).length) ep.entries.push({ id: uid('en'), at, phase: 'closing', values: clean });
  ep.endedAt = at;
  // Los controles pendientes ya no tienen sentido.
  ep.checkins.forEach((c) => { if (!c.doneAt) { c.doneAt = at; c.skipped = true; } });
  save();
}

export function updateEpisodeTimes(episodeId, { startedAt, endedAt }) {
  const ep = getEpisode(episodeId);
  if (!ep) return;
  if (startedAt) ep.startedAt = startedAt;
  if (endedAt !== undefined) ep.endedAt = endedAt;
  save();
}

export function deleteEpisode(id) {
  data.episodes = data.episodes.filter((e) => e.id !== id);
  save();
}

// Episodio pasado completo, en una sola operación.
export function addPastEpisode({ kind = 'unknown', startedAt, endedAt, phaseValues, meds }) {
  rememberKind(kind);
  const ep = {
    id: uid('ep'), kind, startedAt, endedAt, source: 'past',
    entries: [], meds: [], checkins: [], quickNotes: [],
  };
  for (const [phase, values] of Object.entries(phaseValues)) {
    const clean = cleanValues(values);
    if (Object.keys(clean).length) {
      const at = phase === 'closing' ? endedAt : startedAt;
      ep.entries.push({ id: uid('en'), at, phase, values: clean });
    }
  }
  for (const m of meds) {
    if (!m.name?.trim()) continue;
    ep.meds.push({ id: uid('md'), at: m.at || startedAt, name: m.name.trim(), dose: (m.dose || '').trim(), step: 'extra' });
    rememberMedication(m.name, m.dose);
  }
  data.episodes.push(ep);
  save();
  return ep;
}

// Une el episodio `fromId` dentro de `intoId` (para «es el mismo episodio»).
export function mergeEpisodes(intoId, fromId) {
  const into = getEpisode(intoId);
  const from = getEpisode(fromId);
  if (!into || !from || into === from) return;
  if (from.kind === 'migraine') into.kind = 'migraine';
  into.startedAt = [into.startedAt, from.startedAt].sort()[0];
  const ends = [into.endedAt, from.endedAt];
  into.endedAt = ends.includes(null) ? null : ends.sort().at(-1);
  into.entries.push(...from.entries);
  into.meds.push(...from.meds);
  into.checkins.push(...from.checkins);
  into.quickNotes = [...(into.quickNotes || []), ...(from.quickNotes || [])].sort((a, b) => a.at.localeCompare(b.at));
  into.entries.sort((a, b) => a.at.localeCompare(b.at));
  into.meds.sort((a, b) => a.at.localeCompare(b.at));
  data.episodes = data.episodes.filter((e) => e.id !== fromId);
  save();
}

// ---------- notas rápidas del episodio ----------
export function setEpisodeKind(id, kind) {
  const ep = getEpisode(id);
  kind = String(kind || '').trim();
  if (!ep || !kind) return;
  ep.kind = kind;
  rememberKind(kind);
  save();
}

// Guarda un tipo escrito a mano para ofrecerlo la próxima vez.
export function rememberKind(kind) {
  if (!kind || KINDS[kind] || OLD_KINDS[kind] || data.customKinds.includes(kind)) return;
  data.customKinds.push(kind);
  save();
}
export function customKinds() { return data.customKinds; }

// Días: { 'AAAA-MM-DD': 'migraine' | 'headache' | 'phase' }. Migraña gana a otro dolor de cabeza,
// y cualquier dolor gana a 'phase' (pródromo o postdromo sin dolor, que no cuentan como día de dolor).
// «No lo sé aún» y los tipos propios cuentan como dolor de cabeza.
// Un episodio cuenta en todos los días que toca, desde el inicio hasta el fin (o ahora si sigue abierto).
export function painDays() {
  const out = {};
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  for (const ep of data.episodes) {
    const end = new Date(ep.endedAt || nowISO());
    const d = new Date(ep.startedAt);
    d.setHours(0, 0, 0, 0);
    for (let i = 0; d <= end && i < 400; i++, d.setDate(d.getDate() + 1)) {
      const k = key(d);
      const v = ep.kind === 'migraine' ? 'migraine' : NO_PAIN_KINDS.includes(ep.kind) ? 'phase' : 'headache';
      const rank = { phase: 1, headache: 2, migraine: 3 };
      if (!out[k] || rank[v] > rank[out[k]]) out[k] = v;
    }
  }
  return out;
}

export function addNote(episodeId, text, at = nowISO()) {
  const ep = getEpisode(episodeId);
  if (!ep || !text?.trim()) return;
  ep.quickNotes.push({ id: uid('nt'), at, text: text.trim() });
  save();
}
export function deleteNote(episodeId, noteId) {
  const ep = getEpisode(episodeId);
  if (!ep) return;
  ep.quickNotes = ep.quickNotes.filter((n) => n.id !== noteId);
  save();
}

// ---------- medicación diaria / preventiva ----------
export function saveDailyMed(med) {
  data.dailyMeds.push({ id: uid('dm'), name: med.name.trim(), dose: (med.dose || '').trim(), time: med.time || '' });
  data.dailyMeds.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  save();
}
export function deleteDailyMed(id) {
  data.dailyMeds = data.dailyMeds.filter((m) => m.id !== id);
  save();
}
export function dailyMedTaken(date, medId) {
  return data.dailyMedLog.find((l) => l.date === date && l.medId === medId) || null;
}
export function toggleDailyMed(date, medId) {
  const taken = dailyMedTaken(date, medId);
  if (taken) data.dailyMedLog = data.dailyMedLog.filter((l) => l !== taken);
  else data.dailyMedLog.push({ id: uid('dt'), date, medId, at: nowISO() });
  save();
  return !taken;
}

// ---------- diario de factores ----------
export function getDailyLog(date) { return data.dailyLogs.find((d) => d.date === date); }
export function saveDailyLog(date, values) {
  const clean = cleanValues(values);
  const existing = getDailyLog(date);
  if (existing) { existing.values = clean; existing.updatedAt = nowISO(); }
  else data.dailyLogs.push({ id: uid('dl'), date, values: clean, updatedAt: nowISO() });
  save();
}

// ---------- copia de seguridad (JSON) ----------
export function exportJSON() {
  return JSON.stringify({ app: 'MigBuddy', exportedAt: nowISO(), ...data }, null, 2);
}
export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || !Array.isArray(parsed.episodes) || !Array.isArray(parsed.metrics)) {
    throw new Error('El archivo no es una copia de MigBuddy.');
  }
  delete parsed.app;
  delete parsed.exportedAt;
  data = migrate(parsed);
  save();
}

// ---------- helpers ----------
function cleanValues(values = {}) {
  const out = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === '' || v === null || v === undefined) continue;
    if (Array.isArray(v) && !v.length) continue;
    out[k] = v;
  }
  return out;
}
