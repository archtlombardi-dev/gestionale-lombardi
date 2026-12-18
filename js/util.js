'use strict';
/* Funzioni di utilità generiche */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const nl2br = (v) => esc(v).replace(/\n/g, '<br>');

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function oggiISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}
function oraAdesso() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function fmtData(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return isNaN(d) ? iso : d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function fmtDataLunga(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return isNaN(d) ? iso : d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function fmtEuro(n) {
  if (n === '' || n === null || n === undefined || isNaN(Number(n))) return '';
  return Number(n).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
}
function aggiungiGiorni(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + Number(n));
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}
/** giorni tra oggi e la data (negativo = passata) */
function giorniA(iso) {
  if (!iso) return null;
  const a = new Date(oggiISO() + 'T00:00:00');
  const b = new Date(iso + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}

function toast(msg, tipo = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + tipo;
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('via'), 2600);
  setTimeout(() => t.remove(), 3200);
}

/* ---------- Form ---------- */

/** f: {k, label, type, options, ph, full, req, rows} */
function campo(f, val) {
  const cls = 'campo' + (f.full ? ' full' : '');
  const req = f.req ? ' required' : '';
  const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  const lab = `<span>${esc(f.label)}${f.req ? ' *' : ''}</span>`;
  if (f.type === 'textarea') {
    return `<label class="${cls}">${lab}<textarea name="${f.k}" rows="${f.rows || 3}"${ph}${req}>${esc(val)}</textarea></label>`;
  }
  if (f.type === 'select') {
    const opts = (Array.isArray(f.options) ? f.options.map((o) => [o, o]) : Object.entries(f.options))
      .map(([v, l]) => `<option value="${esc(v)}"${String(val ?? '') === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('');
    return `<label class="${cls}">${lab}<select name="${f.k}"${req}>${opts}</select></label>`;
  }
  const extra = f.type === 'number' ? ` step="${f.step || 'any'}"${f.min !== undefined ? ` min="${f.min}"` : ''}${f.max !== undefined ? ` max="${f.max}"` : ''}` : '';
  const list = f.list ? ` list="${f.list}"` : '';
  return `<label class="${cls}">${lab}<input type="${f.type || 'text'}" name="${f.k}" value="${esc(val)}"${ph}${req}${extra}${list}></label>`;
}

function leggiForm(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name || el.dataset.skip !== undefined) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'number') o[el.name] = el.value === '' ? '' : Number(el.value);
    else o[el.name] = typeof el.value === 'string' ? el.value.trim() : el.value;
  }
  return o;
}

/* ---------- Finestre di dialogo ---------- */

function apriModal({ titolo, corpo, ok = 'Salva', annulla = 'Annulla', pericolo = false, extra = null, largo = false }) {
  return new Promise((res) => {
    const d = $('#modal');
    d.className = largo ? 'largo' : '';
    d.innerHTML = `<form class="modal-form">
      <h2>${esc(titolo)}</h2>
      <div class="modal-body">${corpo}</div>
      <div class="modal-actions">
        ${extra ? `<button type="button" class="btn danger-ghost" data-extra>${esc(extra)}</button>` : ''}
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>${esc(annulla)}</button>
        ${ok ? `<button type="submit" class="btn ${pericolo ? 'danger' : 'primary'}">${esc(ok)}</button>` : ''}
      </div></form>`;
    let fatto = false;
    const fine = (v) => { if (!fatto) { fatto = true; res(v); } if (d.open) d.close(); };
    const f = d.querySelector('form');
    d.querySelector('[data-close]').onclick = () => fine(null);
    const ex = d.querySelector('[data-extra]');
    if (ex) ex.onclick = () => fine({ _extra: true });
    f.onsubmit = (e) => { e.preventDefault(); fine(leggiForm(f)); };
    d.onclose = () => fine(null);
    d.showModal();
    const primo = d.querySelector('input:not([type=hidden]),textarea,select');
    if (primo && !('ontouchstart' in window)) primo.focus();
  });
}

async function conferma(msg, ok = 'Elimina') {
  const r = await apriModal({ titolo: 'Conferma', corpo: `<p>${esc(msg)}</p>`, ok, pericolo: true });
  return !!r;
}

/* ---------- Immagini ---------- */

function caricaImmagine(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Immagine non leggibile: ' + file.name)); };
    img.src = url;
  });
}
function ridimensiona(img, max, q) {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const cv = document.createElement('canvas');
  cv.width = Math.round(img.naturalWidth * s);
  cv.height = Math.round(img.naturalHeight * s);
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(img, 0, 0, cv.width, cv.height);
  return new Promise((r) => cv.toBlob(r, 'image/jpeg', q));
}
/** Comprime la foto (lato lungo 1800px) e crea la miniatura */
async function preparaFoto(file) {
  const img = await caricaImmagine(file);
  const blob = await ridimensiona(img, 1800, 0.82);
  const thumb = await ridimensiona(img, 420, 0.7);
  return { blob, thumb };
}

const _urlCache = new Map();
function fotoSrc(f, mini = false) {
  const k = f.id + (mini ? ':t' : '');
  if (!_urlCache.has(k)) {
    const b = mini ? (f.thumb || f.blob) : f.blob;
    if (!b) return '';
    _urlCache.set(k, URL.createObjectURL(b));
  }
  return _urlCache.get(k);
}
function fotoRevoca(id) {
  for (const k of [id, id + ':t']) {
    if (_urlCache.has(k)) { URL.revokeObjectURL(_urlCache.get(k)); _urlCache.delete(k); }
  }
}

function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}
async function dataURLToBlob(u) {
  return (await fetch(u)).blob();
}
function scarica(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
