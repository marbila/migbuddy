// Utilidades de interfaz: formato, campos de métricas, modales y avisos.
import { t, locale } from './i18n.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- fechas ----------
// Los formatos siguen el idioma elegido (se crean de nuevo si cambia).
const fmts = {};
function fmt(name, opts) {
  const key = `${locale()}:${name}`;
  return (fmts[key] ??= new Intl.DateTimeFormat(locale(), opts));
}
export const fmtDateTime = (iso) => (iso ? fmt('dt', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '');
export const fmtDate = (iso) => (iso ? fmt('d', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso)) : '');
export const fmtTime = (iso) => (iso ? fmt('t', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '');
export const fmtMonth = (date) => fmt('m', { month: 'long', year: 'numeric' }).format(date);

export function fmtDuration(ms) {
  const neg = ms < 0;
  ms = Math.abs(ms);
  const totalMin = Math.floor(ms / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  const s = d ? `${d} d ${h} h` : h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
  return neg ? `-${s}` : s;
}

export function fmtAgo(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  return t('hace {d}', { d: fmtDuration(ms) });
}

// Valor para <input type="datetime-local"> en hora local.
export function toLocalInput(iso) {
  const d = iso ? new Date(iso) : new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function fromLocalInput(value) {
  return value ? new Date(value).toISOString() : null;
}
export function todayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ---------- campos de métricas ----------
export function metricField(metric, value) {
  const v = value ?? '';
  const id = esc(metric.id);
  const head = `<div class="field" data-metric="${id}" data-type="${metric.type}">
    <div class="label">${esc(t(metric.name))}${metric.unit ? ` <span class="muted small">(${esc(t(metric.unit))})</span>` : ''}</div>
    ${metric.hint ? `<div class="hint" style="margin:-4px 0 8px">${esc(t(metric.hint))}</div>` : ''}
    <input type="hidden" name="${id}" value="${esc(v)}">`;
  let body = '';
  switch (metric.type) {
    case 'scale':
      if (metric.id === 'm_intensidad') { body = intensityScale(v); break; }
      body = `<div class="scale">${Array.from({ length: 10 }, (_, i) => i + 1)
        .map((n) => `<button type="button" data-act="pick" data-v="${n}" class="${String(v) === String(n) ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="scale-legend"><span>${t('1 · leve')}</span><span>${t('10 · lo peor')}</span></div>`;
      break;
    case 'boolean':
      body = `<div class="choice">
        <button type="button" data-act="pick" data-v="true" class="${v === true || v === 'true' ? 'on' : ''}">${t('Sí')}</button>
        <button type="button" data-act="pick" data-v="false" class="${v === false || v === 'false' ? 'on' : ''}">${t('No')}</button></div>`;
      break;
    case 'number':
      body = `<div class="stepper">
        <button type="button" data-act="step" data-d="-1" aria-label="${t('Menos')}">−</button>
        <input type="number" inputmode="decimal" step="any" data-bind value="${esc(v)}">
        <button type="button" data-act="step" data-d="1" aria-label="${t('Más')}">+</button></div>`;
      break;
    case 'choice':
    case 'multi':
      return optionsField(metric, value);
    case 'time':
      body = `<div class="time-row"><input type="time" data-bind value="${esc(v)}">
        <button type="button" class="btn inline" data-act="now">${t('Ahora')}</button></div>`;
      break;
    default:
      body = `<textarea data-bind rows="3">${esc(v)}</textarea>`;
  }
  return `${head}${body}</div>`;
}

// Intensidad del dolor: de 10 a 1, con el nombre y la descripción de cada tramo.
const BANDS = [
  [9, 'Insoportable', 'No puedo hacer nada por el dolor'],
  [7, 'Fuerte', 'No puedo hacer casi nada'],
  [5, 'Moderado', 'No puedo hacer algunas cosas'],
  [3, 'Leve', 'Puedo hacer casi todo'],
  [1, 'Me duele un poco', 'Lo noto, pero no me limita'],
];
function intensityScale(v) {
  const rows = [];
  for (let n = 10; n >= 1; n--) {
    const [, name, desc] = BANDS.find(([min]) => n >= min);
    rows.push(`<button type="button" data-act="pick" data-v="${n}" class="${String(v) === String(n) ? 'on' : ''}" style="--lvl:${n / 10}">
      <span class="n">${n}</span><span class="txt"><b class="${n % 2 ? 'sub' : ''}">${esc(t(name))}</b><span class="desc">${esc(t(desc))}</span></span></button>`);
  }
  return `<div class="intensity">${rows.join('')}</div>`;
}

// Escalas que se muestran siempre enteras (no son síntomas que «tienes o no»).
const PLAIN_SCALES = ['m_intensidad', 'm_eficacia', 'm_estres'];
const isChip = (m) => m.type === 'boolean' || (m.type === 'scale' && !PLAIN_SCALES.includes(m.id));

// Varias métricas seguidas. Los síntomas se juntan en un solo bloque de botones («marca lo que notes»):
// - Sí/No: tocar = Sí; sin marcar = no se apunta nada.
// - Con número (p. ej. anomia): tocar despliega debajo su escala 1-10; sin número no se apunta nada.
export function metricFields(metrics, values = {}, { boolLabel = 'Marca lo que notes' } = {}) {
  const chips = metrics.filter(isChip);
  let chipsDone = false;
  return metrics.map((m) => {
    if (!isChip(m)) return metricField(m, values[m.id]);
    if (chipsDone) return '';
    chipsDone = true;
    const buttons = chips.map((b) => {
      const v = values[b.id];
      if (b.type === 'scale') {
        const on = v !== undefined && v !== null && v !== '';
        return `<button type="button" class="chip ${on ? 'on' : ''}" data-act="reveal" data-for="${esc(b.id)}" aria-pressed="${on}">${esc(t(b.name))}</button>`;
      }
      const on = v === true || v === 'true';
      return `<span data-metric="${esc(b.id)}" data-type="boolean"><input type="hidden" name="${esc(b.id)}" value="${v === undefined || v === null ? '' : esc(String(v))}">` +
        `<button type="button" class="chip ${on ? 'on' : ''}" data-act="toggle" aria-pressed="${on}">${esc(t(b.name))}</button></span>`;
    }).join('');
    // Escala de cada síntoma con número: oculta hasta que marcas su botón.
    const scales = chips.filter((b) => b.type === 'scale').map((b) => {
      const v = values[b.id];
      const on = v !== undefined && v !== null && v !== '';
      return `<div class="chip-scale" data-metric="${esc(b.id)}" data-type="scale" ${on ? '' : 'hidden'}>
        <div class="label">${esc(t(b.name))}: <span class="muted">${t('¿cuánto?')}</span></div>
        ${b.hint ? `<div class="hint" style="margin:-4px 0 8px">${esc(t(b.hint))}</div>` : ''}
        <input type="hidden" name="${esc(b.id)}" value="${on ? esc(String(v)) : ''}">
        <div class="scale">${Array.from({ length: 10 }, (_, i) => i + 1)
          .map((n) => `<button type="button" data-act="pick" data-v="${n}" class="${String(v) === String(n) ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="scale-legend"><span>${t('1 · leve')}</span><span>${t('10 · lo peor')}</span></div>
      </div>`;
    }).join('');
    return `<div class="field"><div class="label">${t(boolLabel)}</div><div class="chips">${buttons}</div>${scales}</div>`;
  }).join('');
}

// Icono de línea sencillo (SVG en línea, sin dependencias).
const ICONS = {
  chevron: '<path d="M9 6l6 6-6 6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  book: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"/>',
};
export const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;

// Lista de opciones (una o varias) con campo «Otro» opcional para escribir.
// Valor guardado: texto (una) o lista de textos (varias). Lo escrito en «Otro» se guarda tal cual.
function optionsField(metric, value) {
  const multi = metric.type === 'multi';
  const options = metric.options || [];
  const selected = value === undefined || value === null || value === '' ? [] : Array.isArray(value) ? value : [value];
  const others = selected.filter((s) => !options.includes(s));
  const otherText = others.join(', ');
  const hidden = multi ? (selected.length ? JSON.stringify(selected) : '') : (selected[0] ?? '');
  return `<div class="field" data-metric="${esc(metric.id)}" data-type="${metric.type}">
    <div class="label">${esc(t(metric.name))}${multi ? ` <span class="muted small">(${t('puedes marcar varias')})</span>` : ''}</div>
    <input type="hidden" name="${esc(metric.id)}" value="${esc(hidden)}">
    <div class="opts">${options.map((o) => `<button type="button" data-act="opt" data-v="${esc(o)}" class="${selected.includes(o) ? 'on' : ''}">${esc(t(o))}</button>`).join('')}
      ${metric.allowOther ? `<button type="button" data-act="other" class="${otherText ? 'on' : ''}">${t('Otro…')}</button>` : ''}</div>
    ${metric.allowOther ? `<input type="text" data-other placeholder="${esc(t('Escribe cuál'))}" value="${esc(otherText)}" ${otherText ? '' : 'hidden'} style="margin-top:8px">` : ''}
  </div>`;
}

// Recalcula el valor oculto de una lista a partir de los botones marcados y del campo «Otro».
function syncOptions(field) {
  const multi = field.dataset.type === 'multi';
  const picked = [...field.querySelectorAll('[data-act=opt].on')].map((b) => b.dataset.v);
  const otherInput = field.querySelector('[data-other]');
  const other = otherInput && !otherInput.hidden ? otherInput.value.trim() : '';
  const all = [...picked, ...(other ? [other] : [])];
  field.querySelector('input[type=hidden]').value = multi ? (all.length ? JSON.stringify(all) : '') : (all[0] ?? '');
}

// Escala de dolor 0-10 (0 = sin dolor) para los controles.
export function painField(name = 'pain') {
  return `<div class="field" data-metric="${name}" data-type="scale">
    <input type="hidden" name="${name}" value="">
    <div class="scale zero">${Array.from({ length: 11 }, (_, i) => i)
      .map((n) => `<button type="button" data-act="pick" data-v="${n}">${n}</button>`).join('')}</div>
    <div class="scale-legend"><span>${t('0 · sin dolor')}</span><span>${t('10 · lo peor')}</span></div></div>`;
}

// Activa los botones de los campos (delegación en el contenedor).
export function bindMetricInputs(root) {
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn?.dataset.act === 'reveal') {
      // Síntoma con número: muestra u oculta su escala. Al desmarcarlo se borra el número.
      const box = btn.closest('.field').querySelector(`.chip-scale[data-metric="${CSS.escape(btn.dataset.for)}"]`);
      const on = !btn.classList.contains('on');
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on);
      box.hidden = !on;
      if (!on) {
        box.querySelector('input[type=hidden]').value = '';
        box.querySelectorAll('[data-act=pick].on').forEach((b) => b.classList.remove('on'));
      }
      return;
    }
    const field = btn?.closest('[data-metric]');
    if (!field) return;
    const hidden = field.querySelector('input[type=hidden]');
    const act = btn.dataset.act;
    if (act === 'toggle') {
      const on = !btn.classList.contains('on');
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on);
      hidden.value = on ? 'true' : '';
    } else if (act === 'opt' || act === 'other') {
      const multi = field.dataset.type === 'multi';
      const otherBtn = field.querySelector('[data-act=other]');
      const otherInput = field.querySelector('[data-other]');
      const turnOn = !btn.classList.contains('on');
      if (!multi && turnOn) field.querySelectorAll('[data-act=opt], [data-act=other]').forEach((b) => b.classList.remove('on'));
      btn.classList.toggle('on', turnOn);
      if (otherInput) {
        otherInput.hidden = !otherBtn.classList.contains('on');
        if (act === 'other' && turnOn) otherInput.focus();
      }
      syncOptions(field);
    } else if (act === 'pick') {
      const same = hidden.value === btn.dataset.v;
      field.querySelectorAll('[data-act=pick]').forEach((b) => b.classList.remove('on'));
      hidden.value = same ? '' : btn.dataset.v; // tocar otra vez desmarca
      if (!same) btn.classList.add('on');
      field.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (act === 'step') {
      const input = field.querySelector('[data-bind]');
      const n = (parseFloat(input.value) || 0) + Number(btn.dataset.d);
      input.value = Math.max(0, n);
      hidden.value = input.value;
    } else if (act === 'now') {
      const input = field.querySelector('[data-bind]');
      input.value = nowHHMM();
      hidden.value = input.value;
    }
  });
  root.addEventListener('input', (e) => {
    if (e.target.matches('[data-other]')) return syncOptions(e.target.closest('[data-metric]'));
    const input = e.target.closest('[data-bind]');
    const field = input?.closest('[data-metric]');
    if (field) field.querySelector('input[type=hidden]').value = input.value;
  });
}

export function readMetricValues(root) {
  const out = {};
  root.querySelectorAll('[data-metric]').forEach((field) => {
    const raw = field.querySelector('input[type=hidden]').value;
    if (raw === '') return;
    const t = field.dataset.type;
    out[field.dataset.metric] =
      t === 'multi' ? JSON.parse(raw) :
      t === 'scale' || t === 'number' ? Number(raw) :
      t === 'boolean' ? raw === 'true' : raw;
  });
  return out;
}

export function formatValue(metric, v) {
  if (Array.isArray(v)) return esc(v.map((x) => t(x)).join(', '));
  if (!metric) return esc(String(v));
  if (metric.type === 'boolean') return t(v ? 'Sí' : 'No');
  if (metric.type === 'scale') return `${v}/10`;
  if (metric.type === 'number') return `${v}${metric.unit ? ' ' + esc(t(metric.unit)) : ''}`;
  if (metric.type === 'choice') return esc(t(String(v)));
  return esc(String(v));
}

// ---------- aviso breve ----------
let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------- modal ----------
// buttons: [{ label, value, cls }]. Devuelve una promesa con el value elegido (null si se cierra).
export function modal({ title, html = '', buttons = [] }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <h2>${esc(title)}</h2>${html}
      <div class="stack">${buttons.map((b, i) => `<button type="button" class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>
    </div></div>`;
    const close = (val) => { root.innerHTML = ''; resolve(val); };
    root.querySelector('.modal-backdrop').addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-backdrop')) close(null);
      const b = e.target.closest('[data-i]');
      if (b) close(buttons[Number(b.dataset.i)].value);
    });
  });
}

export const confirmModal = (title, html, okLabel = t('Sí'), cls = 'primary') =>
  modal({ title, html, buttons: [{ label: okLabel, value: true, cls }, { label: t('Cancelar'), value: false, cls: 'ghost' }] });

// ---------- descargar / compartir archivos ----------
export async function saveFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const file = new File([blob], filename, { type: mime });
  // En iPhone, la hoja de compartir permite «Guardar en Archivos».
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
