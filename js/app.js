'use strict';
/* Gestionale cantieri – interfaccia */

const app = $('#app');
let IMP = {};          // dati del professionista (impostazioni)
let ctx = {};          // stato della vista corrente
let verbaleDaAprire = null;
let saltaRoute = false;
const actions = {}, changes = {}, submits = {};

const TABS = [
  ['riepilogo', 'Riepilogo'], ['fasi', 'Fasi'], ['visite', 'Visite e verbali'], ['foto', 'Foto'],
  ['promemoria', 'Da verificare'], ['forniture', 'Forniture'], ['sal', 'SAL'], ['economico', 'Preventivo e fatture'], ['documenti', 'Documenti'],
];

const CAMPI_CANTIERE = [
  { gruppo: 'Cantiere', campi: [
    { k: 'nome', label: 'Nome del cantiere', req: true, ph: 'es. Ristrutturazione appartamento Rossi', full: true },
    { k: 'descrizione', label: 'Descrizione dell\'intervento', type: 'textarea', full: true, ph: 'es. manutenzione straordinaria con diversa distribuzione degli spazi interni e rifacimento impianti' },
    { k: 'stato', label: 'Stato', type: 'select', options: STATI_CANTIERE },
  ] },
  { gruppo: 'Immobile', campi: [
    { k: 'indirizzo', label: 'Indirizzo', ph: 'Via Roma 10' },
    { k: 'comune', label: 'Comune' },
    { k: 'condominio', label: 'Condominio', ph: 'Nome del condominio' },
    { k: 'scala', label: 'Scala' }, { k: 'piano', label: 'Piano' }, { k: 'interno', label: 'Interno' },
    { k: 'foglio', label: 'Foglio' }, { k: 'particella', label: 'Particella' }, { k: 'subalterno', label: 'Subalterno' },
  ] },
  { gruppo: 'Committente e condominio', campi: [
    { k: 'committente', label: 'Committente' },
    { k: 'telCommittente', label: 'Telefono committente', type: 'tel' },
    { k: 'emailCommittente', label: 'Email committente', type: 'email' },
    { k: 'amministratore', label: 'Amministratore di condominio' },
    { k: 'telAmministratore', label: 'Telefono amministratore', type: 'tel' },
    { k: 'emailAmministratore', label: 'Email amministratore', type: 'email' },
  ] },
  { gruppo: 'Pratica edilizia', campi: [
    { k: 'tipoPratica', label: 'Titolo edilizio', type: 'select', options: TIPI_PRATICA },
    { k: 'numeroPratica', label: 'Numero pratica' },
    { k: 'protocollo', label: 'Protocollo' },
    { k: 'dataPresentazione', label: 'Data presentazione', type: 'date' },
  ] },
  { gruppo: 'Lavori', campi: [
    { k: 'impresa', label: 'Impresa esecutrice' },
    { k: 'referenteImpresa', label: 'Referente / capocantiere' },
    { k: 'telImpresa', label: 'Telefono impresa', type: 'tel' },
    { k: 'coordinatoreSicurezza', label: 'Coordinatore sicurezza' },
    { k: 'dataInizioLavori', label: 'Data inizio lavori', type: 'date' },
    { k: 'durata', label: 'Durata prevista (giorni)', type: 'number', min: 0, step: 1 },
    { k: 'dataFinePrevista', label: 'Fine lavori prevista', type: 'date' },
    { k: 'dataFineLavori', label: 'Fine lavori effettiva', type: 'date' },
    { k: 'orari', label: 'Orari lavorazioni', ph: '8:00–12:00 / 14:00–18:00' },
    { k: 'importo', label: 'Importo lavori (€)', type: 'number', min: 0, step: '0.01' },
  ] },
  { gruppo: 'Note', campi: [
    { k: 'note', label: 'Note', type: 'textarea', full: true, rows: 4 },
  ] },
];

const CAMPI_FATTURAZIONE = [
  { k: 'cassaPerc', label: 'Cassa previdenziale % (es. Inarcassa 4)', type: 'number', min: 0, max: 100, step: '0.01' },
  { k: 'ivaPerc', label: 'IVA % (0 nel regime forfettario)', type: 'number', min: 0, max: 100, step: '0.01' },
  { k: 'ritenutaPerc', label: 'Ritenuta d\'acconto % (se il cliente è sostituto d\'imposta)', type: 'number', min: 0, max: 100, step: '0.01' },
  { k: 'giorniPagamento', label: 'Giorni per il pagamento delle fatture', type: 'number', min: 0, step: 1 },
];

const CAMPI_IMP = [
  { k: 'titolo', label: 'Titolo', ph: 'Arch.' },
  { k: 'nome', label: 'Nome e cognome', req: true },
  { k: 'ordine', label: 'Iscrizione all\'Ordine', ph: 'Ordine degli Architetti P.P.C. di … n. …', full: true },
  { k: 'studio', label: 'Studio' },
  { k: 'indirizzo', label: 'Indirizzo studio' },
  { k: 'citta', label: 'Città (anche per la data dei documenti)' },
  { k: 'cap', label: 'CAP' },
  { k: 'tel', label: 'Telefono studio', type: 'tel' },
  { k: 'cell', label: 'Cellulare', type: 'tel' },
  { k: 'email', label: 'Email', type: 'email' },
  { k: 'pec', label: 'PEC', type: 'email' },
];

/* ======================================================================
   Avvio e navigazione
   ====================================================================== */

async function avvio() {
  IMP = (await DB.get('impostazioni', 'professionista')) || { id: 'professionista', titolo: 'Arch.' };
  window.addEventListener('hashchange', route);
  SYNC.ascolta(mostraStatoSync);
  SYNC.onCambio = aggiornaDaSync;
  SYNC.avvia().catch(errore);
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  route();
}

async function route() {
  if (saltaRoute) { saltaRoute = false; return; }
  if (ctx.vista === 'visita' && ctx.sporco && location.hash !== ctx.hash) {
    if (!confirm('Ci sono modifiche non salvate alla visita. Uscire comunque?')) {
      saltaRoute = true;
      location.hash = ctx.hash;
      return;
    }
  }
  chiudiStampa();
  const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  $$('.nav a').forEach((a) => a.classList.toggle('attivo', (a.dataset.nav || '') === (p[0] === 'cantiere' ? '' : p[0] || '')));
  try {
    if (!p.length) await vistaDashboard();
    else if (p[0] === 'nuovo') await vistaFormCantiere(null);
    else if (p[0] === 'impostazioni') await vistaImpostazioni();
    else if (p[0] === 'promemoria') await vistaPromemoriaGlobali();
    else if (p[0] === 'cantiere') {
      const c = await DB.get('cantieri', p[1]);
      if (!c) return nonTrovato();
      if (p[2] === 'modifica') await vistaFormCantiere(c);
      else if (p[2] === 'visita') await vistaVisita(c, p[3]);
      else await vistaCantiere(c, TABS.some(([t]) => t === p[2]) ? p[2] : 'riepilogo');
    } else nonTrovato();
  } catch (err) {
    errore(err);
    app.innerHTML = `<div class="vuoto">Si è verificato un errore: ${esc(err.message)}</div>`;
  }
  if (!ctx.mantieniScroll) window.scrollTo(0, 0);
}

function vai(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

/* ---------- Sincronizzazione: stato e aggiornamento della vista ---------- */

function mostraStatoSync(st) {
  const el = $('#sync-stato');
  if (!el) return;
  const ora = SYNC.cfg?.ultimaSync ? new Date(SYNC.cfg.ultimaSync).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '';
  const t = {
    spento: ['', ''],
    pronto: ['☁', 'Sincronizzazione attiva'],
    ok: ['☁ ✓', `Sincronizzato${ora ? ' alle ' + ora : ''}`],
    sync: ['☁ ⟳', st.msg || 'Sincronizzazione…'],
    offline: ['☁ ✕', 'Offline: le modifiche sono salvate sul dispositivo e verranno inviate al ritorno della rete'],
    errore: ['☁ ⚠', 'Errore di sincronizzazione: ' + st.msg],
  }[st.fase] || ['', ''];
  el.hidden = st.fase === 'spento';
  el.className = 'sync-stato s-' + st.fase;
  el.textContent = t[0];
  el.title = t[1];
  const info = $('#sync-info');
  if (info && SYNC.attivo()) info.innerHTML = htmlInfoSync();
}

async function aggiornaDaSync() {
  IMP = (await DB.get('impostazioni', 'professionista')) || IMP;
  // non interrompe una visita in compilazione, una finestra aperta o l'anteprima di stampa
  if ((ctx.vista === 'visita' && ctx.sporco) || $('#modal').open || !$('#stampa').hidden || ctx.vista === 'impostazioni' || ctx.vista === 'form-cantiere') {
    toast('Arrivati aggiornamenti da un altro dispositivo');
    return;
  }
  const y = window.scrollY;
  const aperti = $$('details[open]').map((d) => d.id).filter(Boolean);
  await route();
  for (const id of aperti) { const d = document.getElementById(id); if (d) d.open = true; }
  window.scrollTo(0, y);
}
actions['sync-ora'] = async () => {
  if (!SYNC.attivo()) { vai('#/impostazioni'); return; }
  await SYNC.sincronizza();
  if (SYNC.stato.fase === 'errore') toast(SYNC.stato.msg, 'err');
};

function nonTrovato() {
  ctx = {};
  app.innerHTML = `<div class="vuoto"><p>Pagina non trovata.</p><a class="btn" href="#/">Torna ai cantieri</a></div>`;
}

function errore(err) {
  console.error(err);
  toast('Errore: ' + (err?.message || err), 'err');
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  Promise.resolve().then(() => fn(el, e)).catch(errore);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-chg]');
  if (el && changes[el.dataset.chg]) Promise.resolve().then(() => changes[el.dataset.chg](el, e)).catch(errore);
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-inp]');
  if (el && changes[el.dataset.inp]) changes[el.dataset.inp](el, e);
  if (ctx.vista === 'visita' && e.target.closest('#form-visita')) ctx.sporco = true;
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  Promise.resolve().then(() => submits[f.dataset.form](f, e)).catch(errore);
});
window.addEventListener('beforeunload', (e) => {
  if (ctx.vista === 'visita' && ctx.sporco) { e.preventDefault(); e.returnValue = ''; }
});

/* ======================================================================
   Elementi comuni
   ====================================================================== */

function badgeStato(stato) {
  return `<span class="badge c-${stato}">${STATI_CANTIERE[stato] || stato}</span>`;
}
function perScadenza(a, b) {
  return (a.scadenza || '9999').localeCompare(b.scadenza || '9999') || (a.creato || 0) - (b.creato || 0);
}
function htmlScadenza(iso, fatto) {
  if (!iso) return '';
  const g = giorniA(iso);
  let cls = 'scad';
  let t = 'entro il ' + fmtData(iso);
  if (!fatto) {
    if (g < 0) { cls += ' scaduta'; t = `scaduto il ${fmtData(iso)}`; }
    else if (g === 0) { cls += ' oggi'; t = 'oggi'; }
    else if (g <= 3) cls += ' presto';
  }
  return `<span class="${cls}">${t}</span>`;
}
function htmlPromemoria(p, { nomeCantiere, modifica } = {}) {
  return `<li class="prom${p.fatto ? ' fatto' : ''}" data-pid="${p.id}">
    <label class="check"><input type="checkbox" data-chg="prom-fatto" data-id="${p.id}"${p.fatto ? ' checked' : ''}><span>${esc(p.testo)}</span></label>
    <div class="prom-meta">
      ${nomeCantiere ? `<a href="#/cantiere/${p.cantiereId}/promemoria">${esc(nomeCantiere)}</a>` : ''}
      ${htmlScadenza(p.scadenza, p.fatto)}
      ${p.faseId ? `<span class="muted">${esc(FASI_ID[p.faseId]?.breve || '')}</span>` : ''}
      ${p.fatto && p.dataFatto ? `<span class="muted">verificato il ${fmtData(p.dataFatto)}</span>` : ''}
    </div>
    ${modifica ? `<div class="prom-azioni"><button class="icon" data-act="prom-modifica" data-id="${p.id}" title="Modifica">✎</button><button class="icon" data-act="prom-elimina" data-id="${p.id}" title="Elimina">✕</button></div>` : ''}
  </li>`;
}
function opzioniFase(sel, vuota = true) {
  return (vuota ? '<option value="">—</option>' : '') + FASI.map((f, i) => `<option value="${f.id}"${f.id === sel ? ' selected' : ''}>${i + 1}. ${esc(f.breve)}</option>`).join('');
}

changes['prom-fatto'] = async (el) => {
  const p = await DB.get('promemoria', el.dataset.id);
  if (!p) return;
  p.fatto = el.checked;
  p.dataFatto = el.checked ? oggiISO() : '';
  await DB.put('promemoria', p);
  for (const lista of [ctx.prom]) {
    const i = lista ? lista.findIndex((x) => x.id === p.id) : -1;
    if (i >= 0) lista[i] = p;
  }
  el.closest('li')?.classList.toggle('fatto', p.fatto);
  toast(p.fatto ? 'Segnato come verificato' : 'Riaperto');
};

/* ======================================================================
   Dashboard
   ====================================================================== */

async function vistaDashboard() {
  const [cantieri, prom, visite, fatture] = await Promise.all([DB.all('cantieri'), DB.all('promemoria'), DB.all('visite'), DB.all('fatture')]);
  const filtro = ctx.filtroDash || 'attivo';
  ctx = { vista: 'dashboard', cantieri, prom, visite, filtroDash: filtro, q: '' };
  const nomi = Object.fromEntries(cantieri.map((c) => [c.id, c.nome]));
  const aperti = prom.filter((p) => !p.fatto && nomi[p.cantiereId]).sort(perScadenza);
  const scaduti = aperti.filter((p) => p.scadenza && giorniA(p.scadenza) < 0).length;

  app.innerHTML = `
    <div class="page-head">
      <h1>Cantieri</h1>
      <a class="btn primary" href="#/nuovo">+ Nuovo cantiere</a>
    </div>
    ${!IMP.nome ? `<div class="avviso">Inserisci i tuoi dati professionali in <a href="#/impostazioni">Impostazioni</a>: verranno riportati su verbali, avvisi e cartello di cantiere.</div>` : ''}
    <div class="dash">
      <section>
        <div class="toolbar">
          <input type="search" placeholder="Cerca per nome, indirizzo, committente…" data-inp="cerca">
          <div class="chips">${[['attivo', 'Attivi'], ['sospeso', 'Sospesi'], ['concluso', 'Conclusi'], ['tutti', 'Tutti']]
            .map(([v, l]) => `<button class="chip${filtro === v ? ' on' : ''}" data-act="filtro-dash" data-v="${v}">${l} <small>${v === 'tutti' ? cantieri.length : cantieri.filter((c) => c.stato === v).length}</small></button>`).join('')}</div>
        </div>
        <div id="lista-cantieri">${htmlListaCantieri()}</div>
      </section>
      <aside class="card">
        <h2>Da verificare ${aperti.length ? `<span class="conta">${aperti.length}</span>` : ''}</h2>
        ${scaduti ? `<p class="scad scaduta">${scaduti} promemoria scadut${scaduti === 1 ? 'o' : 'i'}</p>` : ''}
        ${aperti.length ? `<ul class="prom-list">${aperti.slice(0, 15).map((p) => htmlPromemoria(p, { nomeCantiere: nomi[p.cantiereId] })).join('')}</ul>
          ${aperti.length > 15 ? '<a href="#/promemoria">Vedi tutti →</a>' : ''}` : '<p class="muted">Nessun promemoria aperto.</p>'}
        ${htmlDaIncassare(fatture.filter((f) => nomi[f.cantiereId]), nomi)}
      </aside>
    </div>`;
}

function htmlDaIncassare(fatture, nomi) {
  const aperte = fatture.filter((f) => !f.incassata).sort((a, b) => (a.scadenza || '9').localeCompare(b.scadenza || '9'));
  if (!aperte.length) return '';
  const tot = aperte.reduce((s, f) => s + calcolaImporti(f.imponibile, f).netto, 0);
  return `<h2 class="spazio">Fatture da incassare</h2>
    <p><strong>${fmtEuro(tot)}</strong> <span class="muted piccolo">su ${aperte.length} fattur${aperte.length === 1 ? 'a' : 'e'}</span></p>
    <ul class="lista-semplice">${aperte.slice(0, 8).map((f) => `<li><a href="#/cantiere/${f.cantiereId}/economico">n. ${esc(f.numero)} – ${esc(nomi[f.cantiereId])}</a>
      <div class="prom-meta" style="padding-left:0">${fmtEuro(calcolaImporti(f.imponibile, f).netto)} ${htmlScadenza(f.scadenza, false)}</div></li>`).join('')}</ul>`;
}

function htmlListaCantieri() {
  const { cantieri, filtroDash, q, prom, visite } = ctx;
  const ql = q.toLowerCase();
  const ultimaVisita = {};
  for (const v of visite) if (!ultimaVisita[v.cantiereId] || v.data > ultimaVisita[v.cantiereId]) ultimaVisita[v.cantiereId] = v.data;
  const lista = cantieri
    .filter((c) => filtroDash === 'tutti' || c.stato === filtroDash)
    .filter((c) => !ql || [c.nome, c.indirizzo, c.comune, c.committente, c.condominio, c.impresa].join(' ').toLowerCase().includes(ql))
    .sort((a, b) => (b.aggiornato || 0) - (a.aggiornato || 0));
  if (!lista.length) {
    return cantieri.length
      ? '<div class="vuoto">Nessun cantiere corrisponde ai filtri.</div>'
      : `<div class="vuoto"><p>Non hai ancora nessun cantiere.</p><a class="btn primary" href="#/nuovo">+ Crea il primo cantiere</a></div>`;
  }
  return `<div class="griglia-cantieri">${lista.map((c) => {
    const fc = faseCorrente(c);
    const n = fc ? c.fasi.indexOf(fc) + 1 : c.fasi.length;
    const perc = avanzamento(c);
    const ap = prom.filter((p) => p.cantiereId === c.id && !p.fatto);
    const sc = ap.filter((p) => p.scadenza && giorniA(p.scadenza) < 0).length;
    return `<div class="card cantiere">
      <a class="cantiere-link" href="#/cantiere/${c.id}">
        <div class="cc-top"><h3>${esc(c.nome)}</h3>${badgeStato(c.stato)}</div>
        <div class="muted">${esc([c.indirizzo, c.comune].filter(Boolean).join(', ') || '—')}</div>
        ${c.committente ? `<div class="muted piccolo">Committente: ${esc(c.committente)}</div>` : ''}
        <div class="fase-chip">Fase ${n}/${c.fasi.length} · ${esc(fc ? FASI_ID[fc.id].breve : 'Tutte le fasi completate')}</div>
        <div class="progress" title="Avanzamento ${perc}%"><span style="width:${perc}%"></span></div>
        <div class="cc-meta">
          <span>${perc}%</span>
          ${ap.length ? `<span class="${sc ? 'scad scaduta' : ''}">🔔 ${ap.length} da verificare</span>` : ''}
          ${ultimaVisita[c.id] ? `<span>Ultima visita ${fmtData(ultimaVisita[c.id])}</span>` : ''}
        </div>
      </a>
      <div class="cc-azioni">
        <a class="btn small primary" href="#/cantiere/${c.id}/visita/nuova">📋 Nuova visita</a>
        <a class="btn small" href="#/cantiere/${c.id}/fasi">Fasi</a>
        <a class="btn small" href="#/cantiere/${c.id}/documenti">Documenti</a>
      </div>
    </div>`;
  }).join('')}</div>`;
}

changes.cerca = (el) => { ctx.q = el.value; $('#lista-cantieri').innerHTML = htmlListaCantieri(); };
actions['filtro-dash'] = (el) => {
  ctx.filtroDash = el.dataset.v;
  $$('.chips .chip').forEach((b) => b.classList.toggle('on', b === el));
  $('#lista-cantieri').innerHTML = htmlListaCantieri();
};

/* ======================================================================
   Promemoria di tutti i cantieri
   ====================================================================== */

async function vistaPromemoriaGlobali() {
  const [cantieri, prom] = await Promise.all([DB.all('cantieri'), DB.all('promemoria')]);
  ctx = { vista: 'promemoria', prom };
  const perCantiere = cantieri.map((c) => ({ c, lista: prom.filter((p) => p.cantiereId === c.id && !p.fatto).sort(perScadenza) }))
    .filter((x) => x.lista.length)
    .sort((a, b) => perScadenza(a.lista[0], b.lista[0]));
  app.innerHTML = `
    <div class="page-head"><h1>Da verificare</h1></div>
    <p class="muted">Tutti i promemoria aperti, raggruppati per cantiere.</p>
    ${perCantiere.length ? perCantiere.map(({ c, lista }) => `<section class="card">
      <h2><a href="#/cantiere/${c.id}/promemoria">${esc(c.nome)}</a> <span class="conta">${lista.length}</span></h2>
      <ul class="prom-list">${lista.map((p) => htmlPromemoria(p)).join('')}</ul>
    </section>`).join('') : '<div class="vuoto">Nessun promemoria aperto. 👍</div>'}`;
}

/* ======================================================================
   Nuovo / modifica cantiere
   ====================================================================== */

async function vistaFormCantiere(c) {
  const nuovo = !c;
  const val = c || { stato: 'attivo', orari: '8:00–12:00 / 14:00–18:00' };
  ctx = { vista: 'form-cantiere', c };
  app.innerHTML = `
    <div class="page-head">
      <h1>${nuovo ? 'Nuovo cantiere' : 'Modifica cantiere'}</h1>
      <a class="btn ghost" href="${nuovo ? '#/' : `#/cantiere/${c.id}`}">Annulla</a>
    </div>
    ${nuovo ? '<p class="muted">Compila ciò che sai ora: potrai completare i dati in qualunque momento. Le fasi e le liste di controllo vengono create automaticamente.</p>' : ''}
    <form class="form-grande" data-form="cantiere">
      ${CAMPI_CANTIERE.map((g) => `<fieldset><legend>${g.gruppo}</legend><div class="griglia-campi">
        ${g.campi.map((f) => campo(f, val[f.k])).join('')}</div></fieldset>`).join('')}
      <div class="barra-salva"><button class="btn primary grande">${nuovo ? 'Crea cantiere' : 'Salva modifiche'}</button></div>
    </form>`;
}

submits.cantiere = async (form) => {
  const d = leggiForm(form);
  if (d.dataInizioLavori && d.durata && !d.dataFinePrevista) d.dataFinePrevista = aggiungiGiorni(d.dataInizioLavori, d.durata);
  let c;
  if (ctx.c) {
    c = { ...ctx.c, ...d };
  } else {
    c = { id: uid(), creato: Date.now(), ...d, fasi: nuoveFasi() };
  }
  c.aggiornato = Date.now();
  await DB.put('cantieri', c);
  toast(ctx.c ? 'Cantiere aggiornato' : 'Cantiere creato');
  vai(`#/cantiere/${c.id}`);
};

/* ======================================================================
   Scheda cantiere
   ====================================================================== */

async function caricaCollegati(cid) {
  const [visite, foto, prom, forn, sal, prev, fatt] = await Promise.all(['visite', 'foto', 'promemoria', 'forniture', 'sal', 'preventivi', 'fatture'].map((s) => DB.byCantiere(s, cid)));
  visite.sort((a, b) => (b.data + (b.ora || '')).localeCompare(a.data + (a.ora || '')) || (b.numero || 0) - (a.numero || 0));
  foto.sort((a, b) => (b.data || '').localeCompare(a.data || '') || (a.creato || 0) - (b.creato || 0));
  return { visite, foto, prom, forn, sal, prev, fatt };
}

async function vistaCantiere(c, tab) {
  const dati = await caricaCollegati(c.id);
  const filtroFoto = ctx.vista === 'cantiere' && ctx.c?.id === c.id ? ctx.filtroFoto : 'tutte';
  ctx = { vista: 'cantiere', c, tab, ...dati, filtroFoto: filtroFoto || 'tutte' };
  const fc = faseCorrente(c);
  const apert = dati.prom.filter((p) => !p.fatto).length;
  app.innerHTML = `
    <div class="cant-head">
      <a class="indietro" href="#/">← Cantieri</a>
      <div class="cant-titolo">
        <div><h1>${esc(c.nome)} ${badgeStato(c.stato)}</h1>
          <div class="muted">${esc(DOC.ubicazione(c) || 'Indirizzo non inserito')}</div></div>
        <div class="cant-azioni">
          <a class="btn primary" href="#/cantiere/${c.id}/visita/nuova">📋 Nuova visita</a>
          <a class="btn" href="#/cantiere/${c.id}/modifica">✎ Modifica dati</a>
        </div>
      </div>
      <div class="timeline">${c.fasi.map((f, i) => `<a href="#/cantiere/${c.id}/fasi" data-act="vai-fase" data-f="${f.id}" class="tl st-${f.stato}${fc && fc.id === f.id ? ' corrente' : ''}" title="${esc(nomeFase(f.id))} – ${STATI_FASE[f.stato]}">
          <span class="tl-n">${f.stato === 'completata' ? '✓' : i + 1}</span><span class="tl-l">${esc(FASI_ID[f.id].breve)}</span></a>`).join('')}</div>
    </div>
    <nav class="tabs">${TABS.map(([t, l]) => `<a href="#/cantiere/${c.id}/${t}" class="${t === tab ? 'on' : ''}">${l}${t === 'promemoria' && apert ? ` <span class="conta">${apert}</span>` : ''}${t === 'foto' && dati.foto.length ? ` <small>${dati.foto.length}</small>` : ''}</a>`).join('')}</nav>
    <div id="tab">${htmlTab()}</div>`;
  if (verbaleDaAprire) {
    const vid = verbaleDaAprire;
    verbaleDaAprire = null;
    apriVerbale(vid);
  }
}

function htmlTab() {
  switch (ctx.tab) {
    case 'fasi': return tabFasi();
    case 'visite': return tabVisite();
    case 'foto': return tabFoto();
    case 'promemoria': return tabPromemoria();
    case 'forniture': return tabForniture();
    case 'sal': return tabSal();
    case 'economico': return tabEconomico();
    case 'documenti': return tabDocumenti();
    default: return tabRiepilogo();
  }
}
function aggiornaTab() {
  const aperti = $$('#tab details[open]').map((d) => d.id);
  $('#tab').innerHTML = htmlTab();
  for (const id of aperti) { const d = document.getElementById(id); if (d) d.open = true; }
}
async function salvaCantiere() {
  ctx.c.aggiornato = Date.now();
  await DB.put('cantieri', ctx.c);
}
async function ricaricaCollegati() {
  Object.assign(ctx, await caricaCollegati(ctx.c.id));
}

actions['vai-fase'] = (el) => {
  const id = 'fase-' + el.dataset.f;
  const dopo = () => { const d = document.getElementById(id); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  if (ctx.tab === 'fasi') dopo();
  else { location.hash = el.getAttribute('href'); setTimeout(dopo, 150); }
};

/* ---------- Riepilogo ---------- */

function tabRiepilogo() {
  const { c, visite, prom, foto } = ctx;
  const fc = faseCorrente(c);
  const daFare = fc ? fc.checklist.filter((x) => !x.fatto) : [];
  const aperti = prom.filter((p) => !p.fatto).sort(perScadenza);
  const crit = visite.filter((v) => v.criticita).slice(0, 3);
  const dati = CAMPI_CANTIERE.flatMap((g) => g.campi).filter((f) => !['nome', 'stato', 'note', 'descrizione'].includes(f.k) && c[f.k] !== '' && c[f.k] != null)
    .map((f) => {
      let v = c[f.k];
      if (f.type === 'date') v = fmtData(v);
      if (f.k === 'importo') v = fmtEuro(v);
      if (f.k === 'durata') v = v + ' giorni';
      if (f.type === 'tel') return [f.label, `<a href="tel:${esc(v)}">${esc(v)}</a>`];
      if (f.type === 'email') return [f.label, `<a href="mailto:${esc(v)}">${esc(v)}</a>`];
      return [f.label, esc(v)];
    });
  return `<div class="riepilogo">
    <section class="card">
      <h2>Fase corrente</h2>
      ${fc ? `<p class="fase-corr"><strong>${c.fasi.indexOf(fc) + 1}. ${esc(nomeFase(fc.id))}</strong> ${`<span class="badge st-${fc.stato}">${STATI_FASE[fc.stato]}</span>`}</p>
        ${daFare.length ? `<p class="muted piccolo">Prossime attività:</p><ul class="checklist">${daFare.slice(0, 6).map((x) => `<li><label class="check"><input type="checkbox" data-chg="check" data-f="${fc.id}" data-id="${x.id}"><span>${esc(x.testo)}</span></label></li>`).join('')}</ul>
          ${daFare.length > 6 ? `<a href="#/cantiere/${c.id}/fasi">altre ${daFare.length - 6} attività →</a>` : ''}` : ''}`
        : '<p>Tutte le fasi sono completate. 🎉</p>'}
      <div class="progress grande"><span style="width:${avanzamento(c)}%"></span></div>
      <p class="muted piccolo">Avanzamento complessivo: ${avanzamento(c)}%</p>
    </section>

    <section class="card">
      <h2>Da verificare ${aperti.length ? `<span class="conta">${aperti.length}</span>` : ''}</h2>
      ${aperti.length ? `<ul class="prom-list">${aperti.slice(0, 8).map((p) => htmlPromemoria(p)).join('')}</ul>` : '<p class="muted">Nessun promemoria aperto.</p>'}
      <form class="add-row" data-form="prom-veloce"><input name="testo" placeholder="Aggiungi cosa da verificare…" required><button class="btn small">Aggiungi</button></form>
    </section>

    <section class="card">
      <h2>Ultime visite</h2>
      ${visite.length ? `<ul class="lista-semplice">${visite.slice(0, 4).map((v) => `<li>
        <a href="#/cantiere/${c.id}/visita/${v.id}"><strong>Verbale n. ${esc(v.numero)}</strong> – ${fmtData(v.data)}</a>
        <div class="muted piccolo">${esc((v.lavorazioni || '').slice(0, 140))}${(v.lavorazioni || '').length > 140 ? '…' : ''}</div></li>`).join('')}</ul>`
        : '<p class="muted">Nessuna visita registrata.</p>'}
      ${crit.length ? `<h3 class="rosso">Ultime criticità</h3><ul class="lista-semplice">${crit.map((v) => `<li><span class="muted piccolo">${fmtData(v.data)}</span> ${esc(v.criticita.slice(0, 160))}</li>`).join('')}</ul>` : ''}
      <p class="muted piccolo">${foto.length} foto in archivio</p>
    </section>

    <section class="card">
      <h2>Dati del cantiere</h2>
      ${c.descrizione ? `<p>${nl2br(c.descrizione)}</p>` : ''}
      ${dati.length ? `<dl class="dati">${dati.map(([l, v]) => `<dt>${esc(l)}</dt><dd>${v}</dd>`).join('')}</dl>` : '<p class="muted">Nessun dato inserito.</p>'}
      ${c.note ? `<h3>Note</h3><p>${nl2br(c.note)}</p>` : ''}
      <div class="riga-azioni"><a class="btn small" href="#/cantiere/${c.id}/modifica">✎ Modifica</a>
      <button class="btn small danger-ghost" data-act="elimina-cantiere">Elimina cantiere</button></div>
    </section>
  </div>`;
}

submits['prom-veloce'] = async (f) => {
  const cx = ctx;
  const testo = f.testo.value.trim();
  if (!testo) return;
  const p = { id: uid(), cantiereId: ctx.c.id, testo, scadenza: '', faseId: faseCorrente(ctx.c)?.id || '', fatto: false, creato: Date.now() };
  await DB.put('promemoria', p);
  cx.prom.push(p);
  if (ctx === cx) aggiornaTab();
  toast('Promemoria aggiunto');
};

actions['elimina-cantiere'] = async () => {
  if (!await conferma(`Eliminare definitivamente il cantiere "${ctx.c.nome}" con tutte le visite, le foto e i promemoria? L'operazione non si può annullare.`)) return;
  for (const f of ctx.foto) fotoRevoca(f.id);
  await DB.eliminaCantiere(ctx.c.id);
  toast('Cantiere eliminato');
  vai('#/');
};

/* ---------- Fasi ---------- */

function tabFasi() {
  const c = ctx.c;
  const corr = faseCorrente(c);
  const link = (doc, l) => `<button class="btn small" data-act="doc" data-doc="${doc}">${l}</button>`;
  const azioniFase = {
    regolarita: `<a class="btn small" href="#/cantiere/${c.id}/foto">📷 Foto stato di fatto</a>`,
    rilievo: `<a class="btn small" href="#/cantiere/${c.id}/foto">📷 Foto rilievo</a>`,
    pratica: `<a class="btn small" href="#/cantiere/${c.id}/modifica">✎ Dati della pratica</a>`,
    inizio: link('avviso', '📄 Avviso ai condomini') + link('amministratore', '📄 Lettera all\'amministratore') + link('cartello', '📄 Cartello di cantiere'),
    dl: `<a class="btn small" href="#/cantiere/${c.id}/visita/nuova">📋 Nuova visita</a><a class="btn small" href="#/cantiere/${c.id}/sal">SAL</a>`,
    forniture: `<a class="btn small" href="#/cantiere/${c.id}/forniture">📦 Gestisci forniture</a>`,
    finelavori: link('finelavori', '📄 Elenco documenti fine lavori') + link('report', '📄 Report fotografico'),
    comune: link('finelavori', '📄 Elenco documenti fine lavori') + link('stato', '📄 Relazione finale'),
  };
  return `<p class="muted">Spunta le attività man mano che le completi: lo stato della fase si aggiorna da solo, ma puoi sempre cambiarlo a mano (ad esempio "Non necessaria"). Puoi aggiungere o togliere voci a ogni lista.</p>
  ${c.fasi.map((f, i) => {
    const def = FASI_ID[f.id];
    const fatti = f.checklist.filter((x) => x.fatto).length;
    return `<details class="fase st-${f.stato}" id="fase-${f.id}"${corr && f.id === corr.id ? ' open' : ''}>
      <summary>
        <span class="fase-n">${f.stato === 'completata' ? '✓' : i + 1}</span>
        <span class="fase-nome">${esc(def.nome)}</span>
        <span class="badge st-${f.stato}">${STATI_FASE[f.stato]}</span>
        <span class="fase-cnt">${fatti}/${f.checklist.length}</span>
      </summary>
      <div class="fase-body">
        ${def.info ? `<p class="info">${esc(def.info)}</p>` : ''}
        <div class="griglia-campi">
          <label class="campo"><span>Stato</span><select data-chg="fase-stato" data-f="${f.id}">${Object.entries(STATI_FASE).map(([k, l]) => `<option value="${k}"${k === f.stato ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="campo"><span>Iniziata il</span><input type="date" value="${esc(f.dataInizio)}" data-chg="fase-campo" data-k="dataInizio" data-f="${f.id}"></label>
          <label class="campo"><span>Completata il</span><input type="date" value="${esc(f.dataFine)}" data-chg="fase-campo" data-k="dataFine" data-f="${f.id}"></label>
        </div>
        <ul class="checklist">${f.checklist.map((x) => `<li>
          <label class="check"><input type="checkbox" data-chg="check" data-f="${f.id}" data-id="${x.id}"${x.fatto ? ' checked' : ''}><span>${esc(x.testo)}${x.fatto && x.data ? ` <small class="muted">(${fmtData(x.data)})</small>` : ''}</span></label>
          <button class="icon" data-act="check-elimina" data-f="${f.id}" data-id="${x.id}" title="Rimuovi voce">✕</button></li>`).join('')}</ul>
        <form class="add-row" data-form="check-aggiungi" data-f="${f.id}"><input name="testo" placeholder="Aggiungi un'attività a questa fase…" required><button class="btn small">Aggiungi</button></form>
        <label class="campo full"><span>Note della fase</span><textarea rows="3" data-chg="fase-campo" data-k="note" data-f="${f.id}" placeholder="Annotazioni, riferimenti, esiti…">${esc(f.note)}</textarea></label>
        ${azioniFase[f.id] ? `<div class="riga-azioni">${azioniFase[f.id]}</div>` : ''}
      </div>
    </details>`;
  }).join('')}`;
}

const trovaFase = (id) => ctx.c.fasi.find((f) => f.id === id);

changes.check = async (el) => {
  const f = trovaFase(el.dataset.f);
  const x = f.checklist.find((y) => y.id === el.dataset.id);
  x.fatto = el.checked;
  x.data = el.checked ? oggiISO() : '';
  const tutti = f.checklist.length && f.checklist.every((y) => y.fatto);
  const qualcuno = f.checklist.some((y) => y.fatto);
  if (tutti && f.stato !== 'completata') {
    f.stato = 'completata';
    f.dataFine = f.dataFine || oggiISO();
    f.dataInizio = f.dataInizio || oggiISO();
    toast(`Fase completata: ${FASI_ID[f.id].breve} ✓`);
  } else if (!tutti && f.stato === 'completata') {
    f.stato = 'in_corso';
    f.dataFine = '';
  } else if (qualcuno && f.stato === 'da_iniziare') {
    f.stato = 'in_corso';
    f.dataInizio = f.dataInizio || oggiISO();
  }
  await salvaCantiere();
  ctx.mantieniScroll = true;
  await vistaCantiere(ctx.c, ctx.tab);
  ctx.mantieniScroll = false;
  const d = document.getElementById('fase-' + f.id);
  if (d && ctx.tab === 'fasi') d.open = true;
};
changes['fase-stato'] = async (el) => {
  const f = trovaFase(el.dataset.f);
  f.stato = el.value;
  if (f.stato === 'completata') f.dataFine = f.dataFine || oggiISO();
  if (f.stato === 'in_corso') f.dataInizio = f.dataInizio || oggiISO();
  await salvaCantiere();
  await vistaCantiere(ctx.c, ctx.tab);
  const d = document.getElementById('fase-' + f.id);
  if (d) d.open = true;
};
changes['fase-campo'] = async (el) => {
  trovaFase(el.dataset.f)[el.dataset.k] = el.value;
  await salvaCantiere();
  toast('Salvato');
};
submits['check-aggiungi'] = async (form) => {
  const testo = form.testo.value.trim();
  if (!testo) return;
  const f = trovaFase(form.dataset.f);
  f.checklist.push({ id: uid(), testo, fatto: false });
  if (f.stato === 'completata') f.stato = 'in_corso';
  await salvaCantiere();
  aggiornaTab();
  document.getElementById('fase-' + f.id).open = true;
  $(`#fase-${f.id} [name=testo]`).focus();
};
actions['check-elimina'] = async (el) => {
  const f = trovaFase(el.dataset.f);
  const x = f.checklist.find((y) => y.id === el.dataset.id);
  if (!await conferma(`Rimuovere la voce "${x.testo}"?`, 'Rimuovi')) return;
  f.checklist = f.checklist.filter((y) => y.id !== x.id);
  await salvaCantiere();
  aggiornaTab();
};

/* ---------- Visite ---------- */

function tabVisite() {
  const { c, visite, foto } = ctx;
  return `<div class="riga-azioni"><a class="btn primary" href="#/cantiere/${c.id}/visita/nuova">📋 Nuova visita in cantiere</a></div>
  ${visite.length ? `<div class="lista-visite">${visite.map((v) => {
    const nf = foto.filter((f) => f.visitaId === v.id);
    const nc = nf.filter((f) => f.tipo === 'criticita').length;
    return `<article class="card visita">
      <div class="visita-head">
        <div><h3>Verbale n. ${esc(v.numero)} <span class="muted">– ${fmtDataLunga(v.data)}${v.ora ? ', ore ' + esc(v.ora) : ''}</span></h3>
          ${v.faseId ? `<span class="fase-chip">${esc(FASI_ID[v.faseId]?.breve || '')}</span>` : ''}
          ${v.criticita ? '<span class="badge rosso">Criticità</span>' : ''}
          ${nf.length ? `<span class="muted piccolo">📷 ${nf.length} foto${nc ? ` (${nc} criticità)` : ''}</span>` : ''}</div>
      </div>
      ${v.lavorazioni ? `<p><strong>Lavorazioni:</strong> ${nl2br(v.lavorazioni)}</p>` : ''}
      ${v.criticita ? `<p class="rosso"><strong>Criticità:</strong> ${nl2br(v.criticita)}</p>` : ''}
      ${v.disposizioni ? `<p><strong>Disposizioni:</strong> ${nl2br(v.disposizioni)}</p>` : ''}
      ${nf.length ? `<div class="mini-foto">${nf.slice(0, 8).map((f) => `<img src="${fotoSrc(f, true)}" alt="" data-act="foto-apri" data-id="${f.id}" class="${f.tipo === 'criticita' ? 'crit' : ''}">`).join('')}</div>` : ''}
      <div class="riga-azioni">
        <button class="btn small primary" data-act="verbale" data-id="${v.id}">📄 Genera verbale</button>
        <a class="btn small" href="#/cantiere/${c.id}/visita/${v.id}">✎ Modifica</a>
      </div>
    </article>`;
  }).join('')}</div>` : '<div class="vuoto">Nessuna visita registrata. Dopo ogni sopralluogo registra qui lavorazioni, criticità e foto: il verbale si genera in automatico.</div>'}`;
}

actions.verbale = (el) => apriVerbale(el.dataset.id);

async function apriVerbale(vid) {
  const v = ctx.visite.find((x) => x.id === vid) || await DB.get('visite', vid);
  if (!v) return;
  const foto = ctx.foto.filter((f) => f.visitaId === v.id).sort((a, b) => (a.creato || 0) - (b.creato || 0));
  // promemoria aperti al momento della visita (aperti ora oppure chiusi dopo la data della visita)
  const promAperti = ctx.prom.filter((p) => (!p.fatto || (p.dataFatto && p.dataFatto > v.data && p.chiusoInVisita !== v.id)) && (!p.creato || p.daVisita === v.id || new Date(p.creato).toISOString().slice(0, 10) <= v.data)).sort(perScadenza);
  mostraStampa(DOC.verbale({ c: ctx.c, v, foto, promAperti, imp: IMP }), `Verbale ${v.numero} - ${ctx.c.nome} - ${fmtData(v.data).replace(/\//g, '-')}`);
}

/* ---------- Form visita ---------- */

function presentiDefault(c) {
  return [
    IMP.nome && `${DOC.nomeDL(IMP)} – Direttore dei Lavori`,
    c.impresa && `${c.referenteImpresa ? c.referenteImpresa + ' – ' : ''}per l'impresa ${c.impresa}`,
  ].filter(Boolean).join('\n');
}

async function vistaVisita(c, vid) {
  const tutte = await caricaCollegati(c.id);
  let v;
  if (vid && vid !== 'nuova') {
    v = tutte.visite.find((x) => x.id === vid);
    if (!v) return nonTrovato();
  } else {
    const num = tutte.visite.reduce((m, x) => Math.max(m, Number(x.numero) || 0), 0) + 1;
    const fc = faseCorrente(c);
    v = { id: uid(), nuova: true, cantiereId: c.id, numero: num, data: oggiISO(), ora: oraAdesso(), faseId: fc?.id || 'dl',
      meteo: '', presenti: presentiDefault(c), lavorazioni: '', criticita: '', disposizioni: '', note: '' };
  }
  const prom = tutte.prom.filter((p) => !p.fatto || p.chiusoInVisita === v.id).sort(perScadenza);
  ctx = {
    vista: 'visita', c, v, prom, hash: location.hash, sporco: false,
    fotoEsistenti: tutte.foto.filter((f) => f.visitaId === v.id).sort((a, b) => (a.creato || 0) - (b.creato || 0)),
    fotoNuove: [], fotoEliminate: new Set(),
    promChiusi: new Set(prom.filter((p) => p.fatto && p.chiusoInVisita === v.id).map((p) => p.id)),
    visite: tutte.visite, foto: tutte.foto,
  };
  const ta = (k, label, ph, rows = 4, cls = '') => `<label class="campo full ${cls}"><span>${label}</span><textarea name="${k}" rows="${rows}" placeholder="${esc(ph)}">${esc(v[k])}</textarea></label>`;
  app.innerHTML = `
    <div class="cant-head">
      <a class="indietro" href="#/cantiere/${c.id}/visite">← ${esc(c.nome)}</a>
      <h1>${v.nuova ? 'Nuova visita in cantiere' : 'Visita del ' + fmtData(v.data)}</h1>
    </div>
    <form id="form-visita" class="form-grande" data-form="visita">
      <fieldset><legend>Sopralluogo</legend><div class="griglia-campi">
        <label class="campo"><span>Verbale n.</span><input type="number" name="numero" min="1" step="1" value="${esc(v.numero)}" required></label>
        <label class="campo"><span>Data</span><input type="date" name="data" value="${esc(v.data)}" required></label>
        <label class="campo"><span>Ora</span><input type="time" name="ora" value="${esc(v.ora)}"></label>
        <label class="campo"><span>Fase</span><select name="faseId">${opzioniFase(v.faseId)}</select></label>
        <label class="campo"><span>Meteo</span><input name="meteo" value="${esc(v.meteo)}" list="meteo-list" placeholder="Sereno, pioggia…"></label>
        ${ta('presenti', 'Presenti', 'Un nominativo per riga', 3)}
      </div></fieldset>

      <fieldset><legend>Andamento dei lavori</legend>
        ${ta('lavorazioni', 'Lavorazioni eseguite / stato di avanzamento', 'Cosa è stato fatto dall\'ultima visita…', 5)}
      </fieldset>

      <fieldset><legend>Foto</legend>
        <div class="foto-carica">
          <label class="btn primary">📷 Scatta foto<input type="file" accept="image/*" capture="environment" multiple hidden data-chg="visita-foto" data-skip></label>
          <label class="btn">🖼 Dalla galleria<input type="file" accept="image/*" multiple hidden data-chg="visita-foto" data-skip></label>
          <label class="campo inline"><span>Tipo per le nuove foto</span><select id="tipo-default" data-skip>${Object.entries(TIPI_FOTO).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
        </div>
        <div id="foto-visita">${htmlFotoVisita()}</div>
      </fieldset>

      <fieldset class="crit"><legend>Criticità e disposizioni</legend>
        ${ta('criticita', 'Criticità riscontrate', 'Difformità, lavorazioni non a regola d\'arte, problemi di sicurezza…', 4, 'rosso')}
        ${ta('disposizioni', 'Disposizioni impartite all\'impresa', 'Cosa deve essere corretto o eseguito…', 3)}
      </fieldset>

      <fieldset><legend>Da verificare</legend>
        ${prom.length ? `<p class="muted piccolo">Spunta i punti verificati durante questa visita:</p>
          <ul class="checklist">${prom.map((p) => `<li><label class="check"><input type="checkbox" data-chg="visita-prom" data-id="${p.id}" data-skip${ctx.promChiusi.has(p.id) ? ' checked' : ''}><span>${esc(p.testo)} ${htmlScadenza(p.scadenza, false)}</span></label></li>`).join('')}</ul>` : '<p class="muted piccolo">Nessun promemoria aperto.</p>'}
        <div class="griglia-campi">
          <label class="campo full"><span>Nuove cose da verificare (una per riga)</span><textarea name="nuoviProm" rows="3" placeholder="es. Verificare pendenze massetto bagno&#10;es. Controllare consegna serramenti"></textarea></label>
          <label class="campo"><span>Entro il (facoltativo)</span><input type="date" name="scadenzaProm"></label>
        </div>
      </fieldset>

      <fieldset><legend>Note</legend>
        ${ta('note', 'Note aggiuntive', '', 3)}
      </fieldset>

      <div class="barra-salva">
        ${v.nuova ? '' : '<button type="button" class="btn danger-ghost" data-act="visita-elimina">Elimina visita</button>'}
        <span class="spacer"></span>
        <button type="submit" class="btn" name="_azione" value="salva" data-skip>Salva</button>
        <button type="submit" class="btn primary" name="_azione" value="verbale" data-skip>Salva e genera verbale</button>
      </div>
    </form>
    <datalist id="meteo-list"><option>Sereno</option><option>Variabile</option><option>Nuvoloso</option><option>Pioggia</option><option>Neve</option><option>Vento forte</option></datalist>`;
}

function htmlFotoVisita() {
  const lista = [
    ...ctx.fotoEsistenti.filter((f) => !ctx.fotoEliminate.has(f.id)).map((f) => ({ ...f, src: fotoSrc(f, true) })),
    ...ctx.fotoNuove.map((f) => ({ ...f, src: f.src })),
  ];
  if (!lista.length) return '<p class="muted piccolo">Nessuna foto. Le foto vengono ridotte automaticamente per occupare poco spazio.</p>';
  return `<div class="foto-edit">${lista.map((f) => `<div class="foto-item${f.tipo === 'criticita' ? ' crit' : ''}" data-fid="${f.id}">
    <img src="${f.src}" alt="">
    <select data-skip data-chg="visita-foto-tipo">${Object.entries(TIPI_FOTO).map(([k, l]) => `<option value="${k}"${k === f.tipo ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <textarea rows="2" data-skip placeholder="Didascalia…">${esc(f.didascalia)}</textarea>
    <button type="button" class="icon rimuovi" data-act="visita-foto-rimuovi" data-id="${f.id}" title="Rimuovi">✕</button>
  </div>`).join('')}</div>`;
}

function sincronizzaFotoDaForm() {
  for (const el of $$('#foto-visita .foto-item')) {
    const f = ctx.fotoEsistenti.find((x) => x.id === el.dataset.fid) || ctx.fotoNuove.find((x) => x.id === el.dataset.fid);
    if (!f) continue;
    f.tipo = $('select', el).value;
    f.didascalia = $('textarea', el).value.trim();
  }
}

changes['visita-foto'] = async (el) => {
  const files = [...el.files];
  el.value = '';
  if (!files.length) return;
  sincronizzaFotoDaForm();
  const tipo = $('#tipo-default').value;
  const box = $('#foto-visita');
  box.insertAdjacentHTML('afterbegin', `<p class="caricamento">Elaborazione di ${files.length} foto…</p>`);
  for (const file of files) {
    try {
      const { blob, thumb } = await preparaFoto(file);
      ctx.fotoNuove.push({ id: uid(), blob, thumb, src: URL.createObjectURL(thumb), tipo, didascalia: '' });
    } catch (err) { errore(err); }
  }
  ctx.sporco = true;
  box.innerHTML = htmlFotoVisita();
};
changes['visita-foto-tipo'] = (el) => el.closest('.foto-item').classList.toggle('crit', el.value === 'criticita');
actions['visita-foto-rimuovi'] = (el) => {
  sincronizzaFotoDaForm();
  const id = el.dataset.id;
  const n = ctx.fotoNuove.findIndex((f) => f.id === id);
  if (n >= 0) { URL.revokeObjectURL(ctx.fotoNuove[n].src); ctx.fotoNuove.splice(n, 1); }
  else ctx.fotoEliminate.add(id);
  ctx.sporco = true;
  $('#foto-visita').innerHTML = htmlFotoVisita();
};
changes['visita-prom'] = (el) => {
  if (el.checked) ctx.promChiusi.add(el.dataset.id);
  else ctx.promChiusi.delete(el.dataset.id);
  ctx.sporco = true;
};

submits.visita = async (form, e) => {
  const azione = e.submitter?.value || 'salva';
  const d = leggiForm(form);
  sincronizzaFotoDaForm();
  const { c } = ctx;
  const v = { ...ctx.v };
  for (const k of ['numero', 'data', 'ora', 'faseId', 'meteo', 'presenti', 'lavorazioni', 'criticita', 'disposizioni', 'note']) v[k] = d[k];
  delete v.nuova;
  v.creato = v.creato || Date.now();
  v.aggiornato = Date.now();

  for (const f of ctx.fotoEsistenti) {
    if (ctx.fotoEliminate.has(f.id)) { await DB.del('foto', f.id); fotoRevoca(f.id); }
    else await DB.put('foto', { ...f, data: v.data });
  }
  let t = Date.now();
  for (const f of ctx.fotoNuove) {
    await DB.put('foto', { id: f.id, cantiereId: c.id, visitaId: v.id, blob: f.blob, thumb: f.thumb, tipo: f.tipo, didascalia: f.didascalia, data: v.data, creato: t++ });
    URL.revokeObjectURL(f.src);
  }
  for (const p of ctx.prom) {
    const chiudi = ctx.promChiusi.has(p.id);
    if (chiudi && !p.fatto) await DB.put('promemoria', { ...p, fatto: true, dataFatto: v.data, chiusoInVisita: v.id });
    else if (!chiudi && p.fatto && p.chiusoInVisita === v.id) await DB.put('promemoria', { ...p, fatto: false, dataFatto: '', chiusoInVisita: '' });
  }
  for (const testo of (d.nuoviProm || '').split('\n').map((s) => s.trim()).filter(Boolean)) {
    await DB.put('promemoria', { id: uid(), cantiereId: c.id, testo, scadenza: d.scadenzaProm || '', faseId: v.faseId, fatto: false, creato: t++, daVisita: v.id });
  }
  await DB.put('visite', v);

  // la direzione lavori risulta avviata alla prima visita
  const dl = c.fasi.find((f) => f.id === 'dl');
  if (dl && dl.stato === 'da_iniziare') { dl.stato = 'in_corso'; dl.dataInizio = dl.dataInizio || v.data; }
  c.aggiornato = Date.now();
  await DB.put('cantieri', c);

  ctx.sporco = false;
  toast('Visita salvata');
  if (azione === 'verbale') verbaleDaAprire = v.id;
  vai(`#/cantiere/${c.id}/visite`);
};

actions['visita-elimina'] = async () => {
  if (!await conferma('Eliminare questa visita e le sue foto?')) return;
  for (const f of ctx.fotoEsistenti) { await DB.del('foto', f.id); fotoRevoca(f.id); }
  for (const p of ctx.prom) if (p.chiusoInVisita === ctx.v.id) await DB.put('promemoria', { ...p, fatto: false, dataFatto: '', chiusoInVisita: '' });
  await DB.del('visite', ctx.v.id);
  ctx.sporco = false;
  toast('Visita eliminata');
  vai(`#/cantiere/${ctx.c.id}/visite`);
};

/* ---------- Foto ---------- */

function tabFoto() {
  const { foto, filtroFoto, visite } = ctx;
  const lista = filtroFoto === 'tutte' ? foto : foto.filter((f) => f.tipo === filtroFoto);
  const perData = {};
  for (const f of lista) (perData[f.data || ''] ||= []).push(f);
  const numVerbale = Object.fromEntries(visite.map((v) => [v.id, v.numero]));
  return `<div class="foto-carica">
      <label class="btn primary">📷 Scatta foto<input type="file" accept="image/*" capture="environment" multiple hidden data-chg="foto-carica"></label>
      <label class="btn">🖼 Dalla galleria<input type="file" accept="image/*" multiple hidden data-chg="foto-carica"></label>
      <label class="campo inline"><span>Tipo</span><select id="tipo-carica">${Object.entries(TIPI_FOTO).map(([k, l]) => `<option value="${k}"${k === 'stato_fatto' ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      ${foto.length ? '<button class="btn" data-act="doc" data-doc="report">📄 Report fotografico</button>' : ''}
    </div>
    <div class="chips">${[['tutte', 'Tutte'], ...Object.entries(TIPI_FOTO)].map(([k, l]) => {
      const n = k === 'tutte' ? foto.length : foto.filter((f) => f.tipo === k).length;
      return `<button class="chip${filtroFoto === k ? ' on' : ''}" data-act="filtro-foto" data-v="${k}">${l} <small>${n}</small></button>`;
    }).join('')}</div>
    ${lista.length ? Object.entries(perData).map(([data, fs]) => `<h3 class="data-foto">${data ? fmtDataLunga(data) : 'Senza data'}</h3>
      <div class="galleria">${fs.map((f) => `<figure class="${f.tipo === 'criticita' ? 'crit' : ''}" data-act="foto-apri" data-id="${f.id}">
        <img src="${fotoSrc(f, true)}" alt="" loading="lazy">
        <figcaption>${f.didascalia ? esc(f.didascalia) : `<span class="muted">${TIPI_FOTO[f.tipo] || ''}</span>`}${f.visitaId && numVerbale[f.visitaId] ? ` <small class="muted">· verb. ${esc(numVerbale[f.visitaId])}</small>` : ''}</figcaption>
      </figure>`).join('')}</div>`).join('') : '<div class="vuoto">Nessuna foto.</div>'}`;
}

actions['filtro-foto'] = (el) => { ctx.filtroFoto = el.dataset.v; aggiornaTab(); };

changes['foto-carica'] = async (el) => {
  const files = [...el.files];
  el.value = '';
  if (!files.length) return;
  const tipo = $('#tipo-carica').value;
  toast(`Elaborazione di ${files.length} foto…`);
  let t = Date.now();
  for (const file of files) {
    try {
      const { blob, thumb } = await preparaFoto(file);
      await DB.put('foto', { id: uid(), cantiereId: ctx.c.id, visitaId: null, blob, thumb, tipo, didascalia: '', data: oggiISO(), creato: t++ });
    } catch (err) { errore(err); }
  }
  await ricaricaCollegati();
  aggiornaTab();
  toast('Foto salvate');
};

actions['foto-apri'] = async (el) => {
  const f = (ctx.foto || []).find((x) => x.id === el.dataset.id) || await DB.get('foto', el.dataset.id);
  if (!f) return;
  const r = await apriModal({
    titolo: 'Foto',
    largo: true,
    extra: 'Elimina foto',
    corpo: `<img class="foto-grande" src="${fotoSrc(f)}" alt="">
      <div class="griglia-campi">
        ${campo({ k: 'tipo', label: 'Tipo', type: 'select', options: TIPI_FOTO }, f.tipo)}
        ${campo({ k: 'data', label: 'Data', type: 'date' }, f.data)}
        ${campo({ k: 'didascalia', label: 'Didascalia', type: 'textarea', full: true, rows: 2 }, f.didascalia)}
      </div>
      <p><a href="${fotoSrc(f)}" download="foto-${esc(f.data || '')}-${f.id}.jpg">⬇ Scarica foto</a></p>`,
  });
  if (!r) return;
  if (r._extra) {
    if (!await conferma('Eliminare questa foto?')) return;
    await DB.del('foto', f.id);
    fotoRevoca(f.id);
    toast('Foto eliminata');
  } else {
    await DB.put('foto', { ...f, tipo: r.tipo, data: r.data, didascalia: r.didascalia });
    toast('Foto aggiornata');
  }
  await ricaricaCollegati();
  aggiornaTab();
};

/* ---------- Promemoria del cantiere ---------- */

function tabPromemoria() {
  const aperti = ctx.prom.filter((p) => !p.fatto).sort(perScadenza);
  const chiusi = ctx.prom.filter((p) => p.fatto).sort((a, b) => (b.dataFatto || '').localeCompare(a.dataFatto || ''));
  return `<section class="card">
    <h2>Aggiungi cosa da verificare</h2>
    <form class="griglia-campi" data-form="prom-nuovo">
      <label class="campo full"><span>Descrizione *</span><input name="testo" required placeholder="es. Verificare quota soglia porta finestra"></label>
      <label class="campo"><span>Entro il</span><input type="date" name="scadenza"></label>
      <label class="campo"><span>Fase</span><select name="faseId">${opzioniFase(faseCorrente(ctx.c)?.id || '')}</select></label>
      <div class="campo"><span>&nbsp;</span><button class="btn primary">Aggiungi</button></div>
    </form>
  </section>
  <section class="card">
    <h2>Aperti <span class="conta">${aperti.length}</span></h2>
    ${aperti.length ? `<ul class="prom-list">${aperti.map((p) => htmlPromemoria(p, { modifica: true })).join('')}</ul>` : '<p class="muted">Nessun promemoria aperto.</p>'}
  </section>
  ${chiusi.length ? `<details class="card" id="prom-chiusi"><summary><h2>Verificati (${chiusi.length})</h2></summary>
    <ul class="prom-list">${chiusi.map((p) => htmlPromemoria(p, { modifica: true })).join('')}</ul></details>` : ''}`;
}

submits['prom-nuovo'] = async (form) => {
  const cx = ctx;
  const d = leggiForm(form);
  const p = { id: uid(), cantiereId: ctx.c.id, testo: d.testo, scadenza: d.scadenza, faseId: d.faseId, fatto: false, creato: Date.now() };
  await DB.put('promemoria', p);
  cx.prom.push(p);
  if (ctx === cx) aggiornaTab();
  toast('Promemoria aggiunto');
};
actions['prom-modifica'] = async (el) => {
  const p = ctx.prom.find((x) => x.id === el.dataset.id);
  const r = await apriModal({
    titolo: 'Modifica promemoria',
    corpo: `<div class="griglia-campi">
      ${campo({ k: 'testo', label: 'Descrizione', type: 'textarea', full: true, req: true, rows: 2 }, p.testo)}
      ${campo({ k: 'scadenza', label: 'Entro il', type: 'date' }, p.scadenza)}
      <label class="campo"><span>Fase</span><select name="faseId">${opzioniFase(p.faseId)}</select></label>
    </div>`,
  });
  if (!r) return;
  Object.assign(p, r);
  await DB.put('promemoria', p);
  aggiornaTab();
};
actions['prom-elimina'] = async (el) => {
  const p = ctx.prom.find((x) => x.id === el.dataset.id);
  if (!await conferma(`Eliminare il promemoria "${p.testo}"?`)) return;
  await DB.del('promemoria', p.id);
  ctx.prom = ctx.prom.filter((x) => x.id !== p.id);
  aggiornaTab();
};

/* ---------- Forniture ---------- */

const CAMPI_FORNITURA = [
  { k: 'materiale', label: 'Materiale / fornitura', req: true, full: true, ph: 'es. Pavimento gres 60x60' },
  { k: 'fornitore', label: 'Fornitore' },
  { k: 'quantita', label: 'Quantità', ph: 'es. 45 mq' },
  { k: 'stato', label: 'Stato', type: 'select', options: STATI_FORNITURA },
  { k: 'dataOrdine', label: 'Data ordine', type: 'date' },
  { k: 'dataPrevista', label: 'Consegna prevista', type: 'date' },
  { k: 'dataConsegna', label: 'Consegna effettiva', type: 'date' },
  { k: 'ddt', label: 'DDT n.' },
  { k: 'importo', label: 'Importo (€)', type: 'number', min: 0, step: '0.01' },
  { k: 'note', label: 'Note', type: 'textarea', full: true, rows: 2 },
];

function tabForniture() {
  const ordine = { da_ordinare: 0, ordinato: 1, contestato: 2, consegnato: 3 };
  const lista = [...ctx.forn].sort((a, b) => (ordine[a.stato] - ordine[b.stato]) || (a.dataPrevista || '9').localeCompare(b.dataPrevista || '9'));
  return `<div class="riga-azioni"><button class="btn primary" data-act="forn-modifica">+ Nuova fornitura</button></div>
  ${lista.length ? `<div class="tabella-wrap"><table class="tabella">
    <thead><tr><th>Materiale</th><th>Fornitore</th><th>Q.tà</th><th>Stato</th><th>Consegna</th><th>DDT</th><th></th></tr></thead>
    <tbody>${lista.map((f) => {
      const ritardo = f.stato === 'ordinato' && f.dataPrevista && giorniA(f.dataPrevista) < 0;
      return `<tr class="${ritardo ? 'ritardo' : ''}">
        <td><strong>${esc(f.materiale)}</strong>${f.note ? `<div class="muted piccolo">${esc(f.note)}</div>` : ''}</td>
        <td>${esc(f.fornitore)}</td><td>${esc(f.quantita)}</td>
        <td><span class="badge f-${f.stato}">${STATI_FORNITURA[f.stato] || ''}</span></td>
        <td>${f.dataConsegna ? fmtData(f.dataConsegna) : f.dataPrevista ? `prevista ${fmtData(f.dataPrevista)}${ritardo ? ' <span class="scad scaduta">in ritardo</span>' : ''}` : ''}</td>
        <td>${esc(f.ddt)}</td>
        <td class="azioni-riga">${f.stato !== 'consegnato' ? `<button class="btn small" data-act="forn-consegnata" data-id="${f.id}">✓ Consegnata</button>` : ''}<button class="icon" data-act="forn-modifica" data-id="${f.id}" title="Modifica">✎</button></td>
      </tr>`;
    }).join('')}</tbody></table></div>` : '<div class="vuoto">Nessuna fornitura registrata.</div>'}`;
}

actions['forn-modifica'] = async (el) => {
  const f = ctx.forn.find((x) => x.id === el.dataset.id);
  const val = f || { stato: 'da_ordinare' };
  const r = await apriModal({
    titolo: f ? 'Modifica fornitura' : 'Nuova fornitura',
    extra: f ? 'Elimina' : null,
    corpo: `<div class="griglia-campi">${CAMPI_FORNITURA.map((x) => campo(x, val[x.k])).join('')}</div>`,
  });
  if (!r) return;
  if (r._extra) {
    if (!await conferma('Eliminare questa fornitura?')) return;
    await DB.del('forniture', f.id);
  } else {
    if (r.dataConsegna && r.stato !== 'contestato') r.stato = 'consegnato';
    await DB.put('forniture', { ...(f || { id: uid(), cantiereId: ctx.c.id, creato: Date.now() }), ...r });
  }
  await ricaricaCollegati();
  aggiornaTab();
};
actions['forn-consegnata'] = async (el) => {
  const f = ctx.forn.find((x) => x.id === el.dataset.id);
  await DB.put('forniture', { ...f, stato: 'consegnato', dataConsegna: f.dataConsegna || oggiISO() });
  await ricaricaCollegati();
  aggiornaTab();
  toast('Consegna registrata');
};

/* ---------- SAL ---------- */

function tabSal() {
  const lista = [...ctx.sal].sort((a, b) => (a.numero || 0) - (b.numero || 0));
  const tot = lista.reduce((s, x) => s + (Number(x.importo) || 0), 0);
  const ultimaPerc = lista.reduce((m, x) => Math.max(m, Number(x.percentuale) || 0), 0);
  return `<div class="riga-azioni"><button class="btn primary" data-act="sal-modifica">+ Nuovo SAL</button></div>
    <div class="kpi">
      <div class="card"><span class="muted">Avanzamento lavori (ultimo SAL)</span><strong>${ultimaPerc}%</strong><div class="progress"><span style="width:${ultimaPerc}%"></span></div></div>
      <div class="card"><span class="muted">Totale contabilizzato</span><strong>${fmtEuro(tot) || '€ 0,00'}</strong>${ctx.c.importo ? `<span class="muted piccolo">su ${fmtEuro(ctx.c.importo)} di contratto</span>` : ''}</div>
    </div>
    ${lista.length ? `<div class="tabella-wrap"><table class="tabella">
      <thead><tr><th>SAL</th><th>Data</th><th>Descrizione</th><th>%</th><th>Importo</th><th></th></tr></thead>
      <tbody>${lista.map((s) => `<tr><td>${esc(s.numero)}</td><td>${fmtData(s.data)}</td><td>${nl2br(s.descrizione)}</td>
        <td>${s.percentuale !== '' && s.percentuale != null ? esc(s.percentuale) + '%' : ''}</td><td>${fmtEuro(s.importo)}</td>
        <td class="azioni-riga"><button class="icon" data-act="sal-modifica" data-id="${s.id}" title="Modifica">✎</button></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="vuoto">Nessuno stato di avanzamento registrato.</div>'}`;
}

actions['sal-modifica'] = async (el) => {
  const s = ctx.sal.find((x) => x.id === el.dataset.id);
  const val = s || { numero: ctx.sal.reduce((m, x) => Math.max(m, Number(x.numero) || 0), 0) + 1, data: oggiISO() };
  const r = await apriModal({
    titolo: s ? `Modifica SAL n. ${s.numero}` : 'Nuovo stato di avanzamento',
    extra: s ? 'Elimina' : null,
    corpo: `<div class="griglia-campi">
      ${campo({ k: 'numero', label: 'SAL n.', type: 'number', min: 1, step: 1, req: true }, val.numero)}
      ${campo({ k: 'data', label: 'Data', type: 'date', req: true }, val.data)}
      ${campo({ k: 'percentuale', label: 'Avanzamento lavori (%)', type: 'number', min: 0, max: 100, step: 1 }, val.percentuale)}
      ${campo({ k: 'importo', label: 'Importo SAL (€)', type: 'number', min: 0, step: '0.01' }, val.importo)}
      ${campo({ k: 'descrizione', label: 'Lavorazioni contabilizzate', type: 'textarea', full: true, rows: 3 }, val.descrizione)}
      ${campo({ k: 'note', label: 'Note', type: 'textarea', full: true, rows: 2 }, val.note)}
    </div>`,
  });
  if (!r) return;
  if (r._extra) {
    if (!await conferma('Eliminare questo SAL?')) return;
    await DB.del('sal', s.id);
  } else {
    await DB.put('sal', { ...(s || { id: uid(), cantiereId: ctx.c.id, creato: Date.now() }), ...r });
  }
  await ricaricaCollegati();
  aggiornaTab();
};

/* ---------- Preventivo e fatture ---------- */

const percDefault = () => ({
  cassaPerc: IMP.cassaPerc ?? 4,
  ivaPerc: IMP.ivaPerc ?? 22,
  ritenutaPerc: IMP.ritenutaPerc ?? 0,
});
const euro = (n) => fmtEuro(n || 0);

function riepilogoEconomico(prev, fatt) {
  const rif = preventivoRiferimento(prev);
  const preventivo = rif ? imponibilePreventivo(rif) : 0;
  let fatturato = 0, incassato = 0, daIncassare = 0, scadute = 0;
  for (const f of fatt) {
    const c = calcolaImporti(f.imponibile, f);
    fatturato += c.imp;
    if (f.incassata) incassato += c.netto;
    else {
      daIncassare += c.netto;
      if (f.scadenza && giorniA(f.scadenza) < 0) scadute++;
    }
  }
  return { rif, preventivo, fatturato: round2(fatturato), daFatturare: round2(Math.max(0, preventivo - fatturato)), incassato: round2(incassato), daIncassare: round2(daIncassare), scadute };
}

function htmlAllegato(store, r) {
  return r.allegato ? `<button class="btn small" data-act="allegato-apri" data-s="${store}" data-id="${r.id}" title="${esc(r.allegatoNome || '')}">📎 ${esc(r.allegatoNome || 'Allegato')}</button>` : '';
}
function htmlTotali(c, x) {
  return `<table class="totali">
    <tr><th>Imponibile</th><td>${euro(c.imp)}</td></tr>
    ${Number(x.cassaPerc) ? `<tr><th>Cassa previdenziale ${esc(x.cassaPerc)}%</th><td>${euro(c.cassa)}</td></tr>` : ''}
    <tr><th>IVA ${esc(x.ivaPerc || 0)}%</th><td>${euro(c.iva)}</td></tr>
    <tr class="tot"><th>Totale</th><td>${euro(c.totale)}</td></tr>
    ${Number(x.ritenutaPerc) ? `<tr><th>Ritenuta d'acconto ${esc(x.ritenutaPerc)}%</th><td>− ${euro(c.ritenuta)}</td></tr><tr class="tot"><th>Netto a pagare</th><td>${euro(c.netto)}</td></tr>` : ''}
  </table>`;
}

function tabEconomico() {
  const { prev, fatt } = ctx;
  const r = riepilogoEconomico(prev, fatt);
  const prevOrd = [...prev].sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.creato || 0) - (a.creato || 0));
  const fattOrd = [...fatt].sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.creato || 0) - (a.creato || 0));
  return `<div class="kpi kpi-5">
      <div class="card"><span class="muted">Preventivo${r.rif ? ` (${STATI_PREVENTIVO[r.rif.stato].toLowerCase()})` : ''}</span><strong>${euro(r.preventivo)}</strong><span class="muted piccolo">imponibile</span></div>
      <div class="card"><span class="muted">Fatturato</span><strong>${euro(r.fatturato)}</strong>
        ${r.preventivo ? `<div class="progress"><span style="width:${Math.min(100, Math.round(r.fatturato / r.preventivo * 100))}%"></span></div><span class="muted piccolo">${Math.round(r.fatturato / r.preventivo * 100)}% del preventivo</span>` : '<span class="muted piccolo">imponibile</span>'}</div>
      <div class="card"><span class="muted">Da fatturare</span><strong>${euro(r.daFatturare)}</strong><span class="muted piccolo">imponibile</span></div>
      <div class="card"><span class="muted">Incassato</span><strong class="verde">${euro(r.incassato)}</strong><span class="muted piccolo">netto ricevuto</span></div>
      <div class="card"><span class="muted">Da incassare</span><strong class="${r.scadute ? 'rosso' : ''}">${euro(r.daIncassare)}</strong>${r.scadute ? `<span class="scad scaduta">${r.scadute} fattur${r.scadute === 1 ? 'a scaduta' : 'e scadute'}</span>` : '<span class="muted piccolo">netto atteso</span>'}</div>
    </div>

    <section class="card">
      <div class="sez-head"><h2>Preventivi</h2><button class="btn primary small" data-act="prev-modifica">+ Nuovo preventivo</button></div>
      ${prevOrd.length ? prevOrd.map((p) => {
        const c = calcolaImporti(imponibilePreventivo(p), p);
        return `<article class="preventivo${p === r.rif ? ' rif' : ''}">
          <div class="prev-head">
            <h3>Preventivo ${p.numero ? 'n. ' + esc(p.numero) + ' ' : ''}del ${fmtData(p.data)} <span class="badge p-${p.stato}">${STATI_PREVENTIVO[p.stato]}</span></h3>
            ${p.stato === 'accettato' && p.dataAccettazione ? `<span class="muted piccolo">accettato il ${fmtData(p.dataAccettazione)}</span>` : ''}
          </div>
          ${p.oggetto ? `<p>${nl2br(p.oggetto)}</p>` : ''}
          <div class="prev-corpo">
            ${(p.voci || []).length ? `<table class="tabella voci"><thead><tr><th>Prestazione</th><th class="num">Importo</th></tr></thead>
              <tbody>${p.voci.map((v) => `<tr><td>${esc(v.descrizione)}</td><td class="num">${euro(v.importo)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nessuna voce inserita.</p>'}
            ${htmlTotali(c, p)}
          </div>
          ${p.note ? `<p class="muted piccolo">${nl2br(p.note)}</p>` : ''}
          <div class="riga-azioni">
            ${htmlAllegato('preventivi', p)}
            ${p.stato !== 'accettato' ? `<button class="btn small" data-act="prev-accettato" data-id="${p.id}">✓ Segna come accettato</button>` : ''}
            <button class="btn small" data-act="prev-modifica" data-id="${p.id}">✎ Modifica</button>
          </div>
        </article>`;
      }).join('') : '<p class="muted">Nessun preventivo. Inserisci le voci del tuo compenso ed eventualmente allega il PDF che hai inviato al committente.</p>'}
    </section>

    <section class="card">
      <div class="sez-head"><h2>Fatture emesse</h2><button class="btn primary small" data-act="fatt-modifica">+ Nuova fattura</button></div>
      ${fattOrd.length ? `<div class="tabella-wrap"><table class="tabella">
        <thead><tr><th>N.</th><th>Data</th><th>Descrizione</th><th class="num">Imponibile</th><th class="num">Totale</th><th class="num">Netto</th><th>Pagamento</th><th></th></tr></thead>
        <tbody>${fattOrd.map((f) => {
          const c = calcolaImporti(f.imponibile, f);
          const scaduta = !f.incassata && f.scadenza && giorniA(f.scadenza) < 0;
          return `<tr class="${scaduta ? 'ritardo' : ''}">
            <td><strong>${esc(f.numero)}</strong></td><td>${fmtData(f.data)}</td>
            <td>${esc(f.descrizione)}${f.note ? `<div class="muted piccolo">${esc(f.note)}</div>` : ''}</td>
            <td class="num">${euro(c.imp)}</td><td class="num">${euro(c.totale)}</td><td class="num">${euro(c.netto)}</td>
            <td>${f.incassata ? `<span class="badge p-accettato">Incassata</span> <span class="muted piccolo">${fmtData(f.dataIncasso)}</span>`
              : `<span class="badge f-ordinato">Da incassare</span>${f.scadenza ? ' ' + htmlScadenza(f.scadenza, false) : ''}`}</td>
            <td class="azioni-riga">${f.allegato ? `<button class="icon" data-act="allegato-apri" data-s="fatture" data-id="${f.id}" title="${esc(f.allegatoNome || 'Allegato')}">📎</button>` : ''}
              ${!f.incassata ? `<button class="btn small" data-act="fatt-incassata" data-id="${f.id}">✓ Incassata</button>` : ''}
              <button class="icon" data-act="fatt-modifica" data-id="${f.id}" title="Modifica">✎</button></td>
          </tr>`;
        }).join('')}
        <tr class="riga-tot"><th colspan="3">Totale</th><th class="num">${euro(r.fatturato)}</th>
          <th class="num">${euro(fatt.reduce((s, f) => s + calcolaImporti(f.imponibile, f).totale, 0))}</th>
          <th class="num">${euro(fatt.reduce((s, f) => s + calcolaImporti(f.imponibile, f).netto, 0))}</th><th colspan="2"></th></tr>
        </tbody></table></div>` : '<p class="muted">Nessuna fattura emessa.</p>'}
    </section>`;
}

/* Campi comuni per percentuali e allegato nelle finestre di preventivo e fattura */
function htmlCampiPercentuali(x) {
  return `${campo({ k: 'cassaPerc', label: 'Cassa previdenziale %', type: 'number', min: 0, max: 100, step: '0.01' }, x.cassaPerc)}
    ${campo({ k: 'ivaPerc', label: 'IVA %', type: 'number', min: 0, max: 100, step: '0.01' }, x.ivaPerc)}
    ${campo({ k: 'ritenutaPerc', label: 'Ritenuta d\'acconto %', type: 'number', min: 0, max: 100, step: '0.01' }, x.ritenutaPerc)}`;
}
function htmlCampoAllegato(x) {
  return `<label class="campo full"><span>${x.allegato ? 'Sostituisci allegato' : 'Allega file (PDF, immagine…)'}</span><input type="file" name="allegato" data-skip></label>
    ${x.allegato ? `<label class="check full"><input type="checkbox" name="rimuoviAllegato"><span>Rimuovi l'allegato attuale (${esc(x.allegatoNome || '')})</span></label>` : ''}`;
}
/** Legge il file scelto nella finestra appena chiusa e aggiorna il record */
function applicaAllegato(rec, r) {
  const file = $('#modal input[name=allegato]')?.files[0];
  if (file) {
    rec.allegato = file;
    rec.allegatoNome = file.name;
    rec.allegatoTipo = file.type;
  } else if (r.rimuoviAllegato) {
    delete rec.allegato; delete rec.allegatoNome; delete rec.allegatoTipo;
  }
  delete rec.rimuoviAllegato;
}

function righeVoce(v = {}, i) {
  return `<div class="voce-riga">
    <input name="voce_d_${i}" value="${esc(v.descrizione)}" placeholder="es. Progettazione e pratica edilizia" list="voci-list">
    <input name="voce_i_${i}" type="number" step="0.01" min="0" value="${esc(v.importo)}" placeholder="€" data-inp="calc-prev">
    <button type="button" class="icon" data-act="voce-rimuovi" title="Rimuovi">✕</button>
  </div>`;
}
const VOCI_SUGGERITE = ['Verifica della regolarità edilizia e urbanistica', 'Rilievo dello stato di fatto', 'Progetto architettonico', 'Pratica edilizia (CILA/SCIA)',
  'Direzione dei lavori', 'Contabilità e SAL', 'Coordinamento della sicurezza', 'Aggiornamento catastale (DOCFA)', 'Attestato di prestazione energetica (APE)', 'Fine lavori e agibilità', 'Spese e diritti'];

function calcolaInModal() {
  const f = $('#modal form');
  const box = $('#calc-box', f);
  if (!box) return;
  const g = (n) => f.elements[n]?.value;
  let imp;
  if (f.elements.imponibile) imp = Number(g('imponibile')) || 0;
  else imp = $$('[name^=voce_i_]', f).reduce((s, el) => s + (Number(el.value) || 0), 0);
  const x = { cassaPerc: g('cassaPerc'), ivaPerc: g('ivaPerc'), ritenutaPerc: g('ritenutaPerc') };
  box.innerHTML = htmlTotali(calcolaImporti(imp, x), x);
}
changes['calc-prev'] = calcolaInModal;

actions['voce-aggiungi'] = () => {
  const box = $('#voci-box');
  box.insertAdjacentHTML('beforeend', righeVoce({}, Date.now()));
  $$('input', box.lastElementChild)[0].focus();
};
actions['voce-rimuovi'] = (el) => { el.closest('.voce-riga').remove(); calcolaInModal(); };

actions['prev-modifica'] = async (el) => {
  const p = ctx.prev.find((x) => x.id === el.dataset.id);
  const val = p || { data: oggiISO(), stato: 'bozza', voci: [{}], ...percDefault() };
  const attesa = apriModal({
    titolo: p ? 'Modifica preventivo' : 'Nuovo preventivo',
    largo: true,
    extra: p ? 'Elimina' : null,
    corpo: `<div class="griglia-campi">
        ${campo({ k: 'numero', label: 'Numero' }, val.numero)}
        ${campo({ k: 'data', label: 'Data', type: 'date', req: true }, val.data)}
        ${campo({ k: 'stato', label: 'Stato', type: 'select', options: STATI_PREVENTIVO }, val.stato)}
        ${campo({ k: 'dataAccettazione', label: 'Accettato il', type: 'date' }, val.dataAccettazione)}
        ${campo({ k: 'oggetto', label: 'Oggetto', type: 'textarea', full: true, rows: 2, ph: 'es. Prestazioni professionali per la ristrutturazione dell\'appartamento' }, val.oggetto ?? (ctx.c.descrizione || ''))}
      </div>
      <h3>Voci del compenso</h3>
      <div id="voci-box">${(val.voci || []).map((v, i) => righeVoce(v, i)).join('')}</div>
      <button type="button" class="btn small" data-act="voce-aggiungi">+ Aggiungi voce</button>
      <datalist id="voci-list">${VOCI_SUGGERITE.map((v) => `<option>${esc(v)}</option>`).join('')}</datalist>
      <div class="griglia-campi spazio" data-inp="calc-prev">${htmlCampiPercentuali(val)}</div>
      <div id="calc-box"></div>
      <div class="griglia-campi">
        ${campo({ k: 'note', label: 'Note (condizioni, modalità di pagamento…)', type: 'textarea', full: true, rows: 2 }, val.note)}
        ${htmlCampoAllegato(val)}
      </div>`,
  });
  calcolaInModal();
  const r = await attesa;
  if (!r) return;
  if (r._extra) {
    if (!await conferma('Eliminare questo preventivo?')) return;
    await DB.del('preventivi', p.id);
  } else {
    const voci = Object.keys(r).filter((k) => k.startsWith('voce_d_')).map((k) => {
      const i = k.slice(7);
      return { descrizione: r[k], importo: r['voce_i_' + i] === '' ? '' : Number(r['voce_i_' + i]) };
    }).filter((v) => v.descrizione || v.importo !== '');
    const rec = { ...(p || { id: uid(), cantiereId: ctx.c.id, creato: Date.now() }) };
    for (const k of ['numero', 'data', 'stato', 'dataAccettazione', 'oggetto', 'note', 'cassaPerc', 'ivaPerc', 'ritenutaPerc', 'rimuoviAllegato']) rec[k] = r[k];
    rec.voci = voci;
    if (rec.stato === 'accettato' && !rec.dataAccettazione) rec.dataAccettazione = oggiISO();
    applicaAllegato(rec, r);
    await DB.put('preventivi', rec);
    toast('Preventivo salvato');
  }
  await ricaricaCollegati();
  aggiornaTab();
};

actions['prev-accettato'] = async (el) => {
  const p = ctx.prev.find((x) => x.id === el.dataset.id);
  await DB.put('preventivi', { ...p, stato: 'accettato', dataAccettazione: p.dataAccettazione || oggiISO() });
  await ricaricaCollegati();
  aggiornaTab();
  toast('Preventivo accettato');
};

/** Propone il numero successivo all'ultima fattura emessa (in qualunque cantiere) */
async function prossimoNumeroFattura() {
  const tutte = (await DB.all('fatture')).sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.creato || 0) - (a.creato || 0));
  const anno = oggiISO().slice(0, 4);
  const ultima = tutte.find((f) => (f.data || '').startsWith(anno));
  if (!ultima) return tutte.length && /\//.test(tutte[0].numero || '') ? `1/${anno}` : '1';
  const m = String(ultima.numero || '').match(/^(\D*)(\d+)(.*)$/);
  return m ? m[1] + (Number(m[2]) + 1) + m[3] : '';
}

actions['fatt-modifica'] = async (el) => {
  const f = ctx.fatt.find((x) => x.id === el.dataset.id);
  const fatturato = ctx.fatt.reduce((s, x) => s + (Number(x.imponibile) || 0), 0);
  const rif = preventivoRiferimento(ctx.prev);
  const val = f || { numero: await prossimoNumeroFattura(), data: oggiISO(), ...percDefault(), ...(rif ? { cassaPerc: rif.cassaPerc, ivaPerc: rif.ivaPerc, ritenutaPerc: rif.ritenutaPerc } : {}) };
  const attesa = apriModal({
    titolo: f ? `Modifica fattura n. ${f.numero}` : 'Nuova fattura emessa',
    largo: true,
    extra: f ? 'Elimina' : null,
    corpo: `${rif && !f ? `<p class="info">Preventivo: ${euro(imponibilePreventivo(rif))} · già fatturato: ${euro(fatturato)} · residuo: <strong>${euro(Math.max(0, imponibilePreventivo(rif) - fatturato))}</strong></p>` : ''}
      <div class="griglia-campi" data-inp="calc-prev">
        ${campo({ k: 'numero', label: 'Numero', req: true }, val.numero)}
        ${campo({ k: 'data', label: 'Data', type: 'date', req: true }, val.data)}
        ${campo({ k: 'descrizione', label: 'Descrizione', full: true, list: 'fatt-list', ph: 'es. Acconto 30% – progettazione e pratica edilizia' }, val.descrizione)}
        ${campo({ k: 'imponibile', label: 'Imponibile (compenso) €', type: 'number', min: 0, step: '0.01', req: true }, val.imponibile)}
        ${htmlCampiPercentuali(val)}
      </div>
      <datalist id="fatt-list"><option>Acconto</option><option>Acconto all'incarico</option><option>Compenso per progettazione e pratica edilizia</option><option>Direzione lavori – SAL</option><option>Saldo</option></datalist>
      <div id="calc-box"></div>
      <div class="griglia-campi">
        ${campo({ k: 'scadenza', label: 'Scadenza pagamento', type: 'date' }, val.scadenza)}
        <label class="check campo-check"><input type="checkbox" name="incassata"${val.incassata ? ' checked' : ''}><span>Incassata</span></label>
        ${campo({ k: 'dataIncasso', label: 'Data incasso', type: 'date' }, val.dataIncasso)}
        ${campo({ k: 'note', label: 'Note', type: 'textarea', full: true, rows: 2 }, val.note)}
        ${htmlCampoAllegato(val)}
      </div>`,
  });
  calcolaInModal();
  const r = await attesa;
  if (!r) return;
  if (r._extra) {
    if (!await conferma(`Eliminare la fattura n. ${f.numero}?`)) return;
    await DB.del('fatture', f.id);
  } else {
    const rec = { ...(f || { id: uid(), cantiereId: ctx.c.id, creato: Date.now() }), ...r };
    if (!rec.scadenza && !rec.incassata) rec.scadenza = aggiungiGiorni(rec.data, IMP.giorniPagamento ?? 30);
    if (rec.incassata && !rec.dataIncasso) rec.dataIncasso = oggiISO();
    if (!rec.incassata) rec.dataIncasso = '';
    applicaAllegato(rec, r);
    await DB.put('fatture', rec);
    toast('Fattura salvata');
  }
  await ricaricaCollegati();
  aggiornaTab();
};

actions['fatt-incassata'] = async (el) => {
  const f = ctx.fatt.find((x) => x.id === el.dataset.id);
  await DB.put('fatture', { ...f, incassata: true, dataIncasso: oggiISO() });
  await ricaricaCollegati();
  aggiornaTab();
  toast(`Fattura n. ${f.numero} incassata`);
};

actions['allegato-apri'] = async (el) => {
  const r = await DB.get(el.dataset.s, el.dataset.id);
  if (!r?.allegato) return;
  const url = URL.createObjectURL(r.allegato);
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  // le immagini e i PDF si aprono, gli altri file si scaricano
  if (!/^(application\/pdf|image\/)/.test(r.allegatoTipo || r.allegato.type || '')) a.download = r.allegatoNome || 'allegato';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

/* ---------- Documenti ---------- */

const DOCUMENTI = [
  ['verbale-scegli', '📋', 'Verbale di visita in cantiere', 'Generato dai dati di una visita: lavorazioni, criticità, disposizioni e foto.'],
  ['avviso', '📢', 'Avviso di inizio lavori ai condomini', 'Da affiggere in bacheca condominiale.'],
  ['amministratore', '✉️', 'Comunicazione all\'amministratore', 'Lettera di inizio lavori con le richieste per l\'uso delle parti comuni.'],
  ['cartello', '🪧', 'Cartello di cantiere', 'Tabella con i dati del titolo edilizio, dei tecnici e dell\'impresa.'],
  ['report', '📷', 'Report fotografico', 'Tutte le foto del cantiere in ordine cronologico, con didascalie.'],
  ['stato', '📊', 'Relazione sullo stato del cantiere', 'Fasi, visite, SAL, forniture e punti aperti.'],
  ['finelavori', '✅', 'Documentazione di fine lavori', 'Elenco dichiarazioni di conformità e adempimenti per la chiusura della pratica.'],
];

function tabDocumenti() {
  return `<p class="muted">I documenti vengono compilati con i dati del cantiere e delle <a href="#/impostazioni">Impostazioni</a>.
    Nell'anteprima puoi correggere il testo direttamente, poi stampare o salvare in PDF.</p>
    <div class="griglia-doc">${DOCUMENTI.map(([id, ic, t, d]) => `<button class="card doc-btn" data-act="doc" data-doc="${id}">
      <span class="doc-ic">${ic}</span><strong>${t}</strong><span class="muted piccolo">${d}</span></button>`).join('')}</div>`;
}

actions.doc = async (el) => {
  const { c } = ctx;
  const nome = (t) => `${t} - ${c.nome}`;
  switch (el.dataset.doc) {
    case 'verbale-scegli': {
      if (!ctx.visite.length) { toast('Registra prima una visita in cantiere'); return; }
      const r = await apriModal({
        titolo: 'Scegli la visita',
        ok: 'Genera verbale',
        corpo: `<label class="campo full"><span>Visita</span><select name="vid">${ctx.visite.map((v) => `<option value="${v.id}">Verbale n. ${esc(v.numero)} – ${fmtData(v.data)}</option>`).join('')}</select></label>`,
      });
      if (r) apriVerbale(r.vid);
      return;
    }
    case 'avviso': return mostraStampa(DOC.avvisoCondomini({ c, imp: IMP }), nome('Avviso inizio lavori'));
    case 'amministratore': return mostraStampa(DOC.letteraAmministratore({ c, imp: IMP }), nome('Comunicazione amministratore'));
    case 'cartello': return mostraStampa(DOC.cartello({ c, imp: IMP }), nome('Cartello di cantiere'), false);
    case 'report': return mostraStampa(DOC.reportFoto({ c, foto: ctx.foto, imp: IMP }), nome('Report fotografico'));
    case 'stato': return mostraStampa(DOC.statoCantiere({ c, visite: ctx.visite, prom: ctx.prom, forn: ctx.forn, sal: ctx.sal, imp: IMP }), nome('Relazione stato cantiere'));
    case 'finelavori': return mostraStampa(DOC.fineLavori({ c, imp: IMP }), nome('Documentazione fine lavori'));
  }
};

/* ---------- Anteprima di stampa ---------- */

let titoloOriginale = document.title;
function mostraStampa(html, titolo, conCarta = true) {
  if (conCarta) html = DOC.carta(html, IMP);
  const s = $('#stampa');
  s.innerHTML = `<div class="stampa-bar">
      <button class="btn ghost" data-act="stampa-chiudi">✕ Chiudi</button>
      <span class="muted piccolo nascondi-mobile">Puoi modificare il testo cliccandoci sopra prima di stampare.</span>
      <button class="btn primary" data-act="stampa-stampa">🖨 Stampa / Salva PDF</button>
    </div>
    <div class="foglio${conCarta ? '' : ' senza-carta'}" contenteditable="true" spellcheck="false">${html}</div>`;
  s.hidden = false;
  document.body.classList.add('in-stampa');
  titoloOriginale = document.title;
  document.title = titolo;
  s.scrollTop = 0;
}
function chiudiStampa() {
  const s = $('#stampa');
  if (s.hidden) return;
  s.hidden = true;
  s.innerHTML = '';
  document.body.classList.remove('in-stampa');
  document.title = titoloOriginale;
}
actions['stampa-chiudi'] = chiudiStampa;
actions['stampa-stampa'] = () => window.print();
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#stampa').hidden && !$('#modal').open) chiudiStampa(); });

/* ======================================================================
   Impostazioni e backup
   ====================================================================== */

async function vistaImpostazioni() {
  ctx = { vista: 'impostazioni' };
  let spazio = '';
  if (navigator.storage?.estimate) {
    const e = await navigator.storage.estimate();
    spazio = `Spazio utilizzato: ${(e.usage / 1048576).toFixed(1)} MB${e.quota ? ` su ${(e.quota / 1073741824).toFixed(1)} GB disponibili` : ''}.`;
  }
  const persist = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  app.innerHTML = `
    <div class="page-head"><h1>Impostazioni</h1></div>
    <form class="form-grande" data-form="impostazioni">
      <fieldset><legend>Dati del professionista</legend>
        <p class="muted piccolo">Compaiono nella fascia in basso della carta intestata e nei dati di verbali, lettere e cartello di cantiere.</p>
        <div class="griglia-campi">${CAMPI_IMP.map((f) => campo(f, IMP[f.k])).join('')}</div>
      </fieldset>
      <fieldset><legend>Preventivi e fatture</legend>
        <p class="muted piccolo">Valori proposti per i nuovi preventivi e le nuove fatture; si possono cambiare su ogni documento.</p>
        <div class="griglia-campi">${CAMPI_FATTURAZIONE.map((f) => campo(f, IMP[f.k] ?? { cassaPerc: 4, ivaPerc: 22, ritenutaPerc: 0, giorniPagamento: 30 }[f.k])).join('')}</div>
      </fieldset>
      <div class="barra-salva"><span class="spacer"></span><button class="btn primary">Salva</button></div>
    </form>
    <section class="card" id="sezione-sync">
      <h2>Sincronizzazione tra dispositivi</h2>
      <div id="sync-info">${htmlInfoSync()}</div>
    </section>
    <section class="card">
      <h2>Backup dei dati</h2>
      <p>Il backup è un file con tutti i dati e le foto. ${SYNC.attivo() ? 'Con la sincronizzazione attiva i dati sono già anche nel cloud, ma una copia ogni tanto (su chiavetta o disco) resta una buona precauzione.' : 'Senza sincronizzazione i dati sono salvati <strong>solo su questo dispositivo</strong>: esporta un backup con regolarità.'}</p>
      <p class="muted piccolo">${spazio} ${persist ? 'Archiviazione persistente attiva ✓' : 'Archiviazione persistente non confermata dal browser: esegui backup frequenti.'}</p>
      <div class="riga-azioni">
        <button class="btn primary" data-act="backup-esporta">⬇ Esporta backup</button>
        <label class="btn">⬆ Ripristina da backup<input type="file" accept=".json,application/json" hidden data-chg="backup-importa"></label>
      </div>
    </section>`;  caricaSQL();
}

function htmlInfoSync() {
  const cfg = SYNC.cfg;
  const st = SYNC.stato;
  if (SYNC.attivo()) {
    return `<p>✓ Questo dispositivo è collegato al cloud come <strong>${esc(cfg.email)}</strong>.
      Ogni modifica viene inviata in automatico e le modifiche fatte sugli altri dispositivi arrivano qui da sole.</p>
      <p class="muted piccolo">Progetto: ${esc(cfg.url)}<br>Ultima sincronizzazione: ${cfg.ultimaSync ? new Date(cfg.ultimaSync).toLocaleString('it-IT') : 'mai'}
      ${st.fase === 'sync' ? `<br>${esc(st.msg)}` : ''}</p>
      ${st.fase === 'errore' ? `<p class="scad scaduta">⚠ ${esc(st.msg)}</p>` : ''}
      ${st.fase === 'offline' ? '<p class="scad">Offline: le modifiche restano sul dispositivo e verranno inviate al ritorno della rete.</p>' : ''}
      <div class="riga-azioni">
        <button class="btn primary" data-act="sync-ora">⟳ Sincronizza ora</button>
        <button class="btn danger-ghost" data-act="sync-scollega">Scollega questo dispositivo</button>
      </div>`;
  }
  return `<p>Collega telefono, tablet e computer allo stesso archivio online: cantieri, visite, foto, preventivi e fatture
    saranno uguali su tutti i dispositivi. L'app continua a funzionare anche senza rete e invia le modifiche appena la connessione torna.</p>
    <details class="istruzioni"><summary><strong>Prima volta: come preparare l'archivio online (10 minuti)</strong></summary>
      <ol>
        <li>Vai su <a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a> e crea un account gratuito.</li>
        <li>Crea un nuovo progetto (<em>New project</em>): scegli un nome, una password per il database e come regione <strong>Europe (Frankfurt)</strong>.</li>
        <li>Nel progetto apri <strong>SQL Editor</strong>, incolla lo script qui sotto e premi <strong>Run</strong>.
          <div class="sql-box"><button type="button" class="btn small" data-act="sql-copia">📋 Copia lo script</button><pre id="sql-testo">Caricamento…</pre></div></li>
        <li>Apri <strong>Authentication → Users → Add user → Create new user</strong>: inserisci la tua email e una password e spunta <em>Auto Confirm User</em>.</li>
        <li>Apri <strong>Project Settings → API</strong> (o <em>Data API</em>) e copia <strong>Project URL</strong> e la chiave <strong>anon / publishable</strong>.</li>
        <li>Compila il modulo qui sotto. Poi ripeti solo questo ultimo passo sugli altri dispositivi, con gli stessi dati.</li>
      </ol>
    </details>
    <form class="griglia-campi" data-form="sync-collega">
      ${campo({ k: 'url', label: 'Project URL', req: true, ph: 'https://xxxxxxxx.supabase.co', full: true }, cfg?.url)}
      ${campo({ k: 'key', label: 'Chiave anon / publishable', req: true, full: true }, cfg?.key)}
      ${campo({ k: 'email', label: 'Email', type: 'email', req: true }, cfg?.email)}
      ${campo({ k: 'password', label: 'Password', type: 'password', req: true }, '')}
      <div class="campo full"><button class="btn primary">Collega questo dispositivo</button></div>
    </form>
    <p class="muted piccolo">I dati già presenti su questo dispositivo verranno caricati nel cloud e uniti a quelli degli altri dispositivi.</p>`;
}

async function caricaSQL() {
  const pre = $('#sql-testo');
  if (!pre) return;
  try { pre.textContent = await (await fetch('supabase.sql')).text(); } catch { pre.textContent = 'Script non disponibile offline: lo trovi nel file supabase.sql del progetto.'; }
}
actions['sql-copia'] = async () => {
  await navigator.clipboard.writeText($('#sql-testo').textContent);
  toast('Script copiato');
};
submits['sync-collega'] = async (form) => {
  const d = leggiForm(form);
  const btn = $('button', form.lastElementChild);
  btn.disabled = true;
  btn.textContent = 'Collegamento…';
  try {
    await SYNC.collega(d);
    if (SYNC.stato.fase === 'errore') throw new Error(SYNC.stato.msg);
    toast('Dispositivo collegato e sincronizzato');
  } catch (e) {
    errore(e);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Collega questo dispositivo';
    if ($('#sync-info')) { $('#sync-info').innerHTML = htmlInfoSync(); caricaSQL(); }
  }
};
actions['sync-scollega'] = async () => {
  if (!await conferma('Scollegare questo dispositivo dal cloud? I dati restano sul dispositivo ma non verranno più sincronizzati.', 'Scollega')) return;
  await SYNC.scollega();
  $('#sync-info').innerHTML = htmlInfoSync();
  caricaSQL();
};

submits.impostazioni = async (form) => {
  IMP = { id: 'professionista', ...leggiForm(form) };
  await DB.put('impostazioni', IMP);
  toast('Impostazioni salvate');
};

actions['backup-esporta'] = async () => {
  toast('Preparazione backup…');
  const out = { app: 'gestionale-cantieri', versione: 1, esportato: new Date().toISOString() };
  for (const s of DB.STORES) {
    out[s] = [];
    for (const rec of await DB.all(s)) {
      if (s === 'impostazioni' && rec.id === DB.ID_SYNC) continue;
      const r = {};
      for (const [k, v] of Object.entries(rec)) {
        if (k === '_up') continue;
        r[k] = v instanceof Blob ? { __blob: await blobToDataURL(v), name: v.name } : v;
      }
      out[s].push(r);
    }
  }
  out.versione = 2;
  scarica(new Blob([JSON.stringify(out)], { type: 'application/json' }), `backup-cantieri-${oggiISO()}.json`);
};

changes['backup-importa'] = async (el) => {
  const file = el.files[0];
  el.value = '';
  if (!file) return;
  let dati;
  try { dati = JSON.parse(await file.text()); } catch { toast('File non valido', 'err'); return; }
  if (dati.app !== 'gestionale-cantieri') { toast('Il file non è un backup del gestionale', 'err'); return; }
  const n = (dati.cantieri || []).length;
  const r = await apriModal({
    titolo: 'Ripristina backup',
    ok: 'Ripristina',
    pericolo: true,
    corpo: `<p>Il backup del ${esc(new Date(dati.esportato).toLocaleString('it-IT'))} contiene <strong>${n} cantieri</strong> e ${(dati.foto || []).length} foto.</p>
      <label class="campo full"><span>Modalità</span><select name="modo">
        <option value="unisci">Unisci ai dati presenti (i cantieri uguali vengono sovrascritti)</option>
        <option value="sostituisci">Sostituisci tutti i dati presenti</option></select></label>`,
  });
  if (!r) return;
  if (r.modo === 'sostituisci') await DB.svuotaTutto();
  for (const s of DB.STORES) {
    if (!Array.isArray(dati[s])) continue;
    const lista = [];
    for (const rec of dati[s]) {
      if (s === 'impostazioni' && rec.id === DB.ID_SYNC) continue;
      const r = {};
      for (const [k, v] of Object.entries(rec)) {
        if (k === '_up') continue;
        if (v && typeof v === 'object' && typeof v.__blob === 'string') {
          const b = await dataURLToBlob(v.__blob);
          r[k] = v.name ? new File([b], v.name, { type: b.type }) : b;
        }
        else if (s === 'foto' && (k === 'blob' || k === 'thumb') && typeof v === 'string') r[k] = await dataURLToBlob(v); // backup della prima versione
        else r[k] = v;
      }
      lista.push(r);
    }
    await DB.inserisciMolti(s, lista);
  }
  IMP = (await DB.get('impostazioni', 'professionista')) || IMP;
  toast('Backup ripristinato');
  vai('#/');
};

/* ====================================================================== */

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const avevaController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
  // quando arriva una nuova versione dell'app, ricarica la pagina (se non ci sono modifiche in corso)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (avevaController && !(ctx.vista === 'visita' && ctx.sporco) && !$('#modal').open) location.reload();
  });
}
avvio().catch(errore);
