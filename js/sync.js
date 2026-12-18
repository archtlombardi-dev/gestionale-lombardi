'use strict';
/* Sincronizzazione tra dispositivi tramite un progetto Supabase personale.
   - Ogni modifica locale finisce nella "coda" e viene inviata appena c'è rete.
   - Le modifiche degli altri dispositivi vengono scaricate e applicate.
   - Foto e allegati sono caricati nello spazio file privato del progetto.
   - In caso di modifica contemporanea dello stesso elemento vince la più recente. */

const SYNC = (() => {
  const BUCKET = 'allegati';
  const PAGINA = 200;
  let cfg = null;            // {url, key, email, userId, accessToken, refreshToken, scadenza, ultimoPull, ultimaSync}
  let inCorso = null;
  let timer = null;
  let stato = { fase: 'spento', msg: '' };
  const ascoltatori = new Set();

  const attivo = () => !!(cfg && cfg.refreshToken);
  const imposta = (fase, msg = '') => { stato = { fase, msg }; ascoltatori.forEach((f) => f(stato)); };

  async function carica() {
    cfg = (await DB.get('impostazioni', DB.ID_SYNC)) || null;
    imposta(attivo() ? 'pronto' : 'spento');
  }
  async function salvaCfg() {
    await DB.put('impostazioni', { ...cfg, id: DB.ID_SYNC }, { daSync: true });
  }

  function messaggioErrore(j, status) {
    const m = j?.error_description || j?.msg || j?.message || j?.error || '';
    if (/invalid login credentials/i.test(m)) return 'Email o password non corretti.';
    if (/email not confirmed/i.test(m)) return 'Email non confermata: conferma l\'utente nel progetto Supabase.';
    return m || 'Errore ' + status;
  }

  async function auth(params, body, url = cfg.url, key = cfg.key) {
    const r = await fetch(`${url}/auth/v1/token?grant_type=${params}`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(messaggioErrore(j, r.status));
      e.status = r.status;
      throw e;
    }
    return j;
  }
  function salvaToken(j) {
    cfg.accessToken = j.access_token;
    cfg.refreshToken = j.refresh_token;
    cfg.scadenza = Date.now() + (j.expires_in || 3600) * 1000;
    if (j.user?.id) cfg.userId = j.user.id;
  }

  async function token() {
    if (cfg.accessToken && Date.now() < cfg.scadenza - 60000) return cfg.accessToken;
    try {
      salvaToken(await auth('refresh_token', { refresh_token: cfg.refreshToken }));
    } catch (e) {
      if (e.status === 400 || e.status === 401) {
        cfg.refreshToken = '';
        await salvaCfg();
        throw new Error('Accesso scaduto: ricollega la sincronizzazione dalle Impostazioni.');
      }
      throw e;
    }
    await salvaCfg();
    return cfg.accessToken;
  }

  async function api(percorso, opts = {}) {
    const t = await token();
    const r = await fetch(cfg.url + percorso, {
      ...opts,
      headers: { apikey: cfg.key, Authorization: 'Bearer ' + t, ...(opts.headers || {}) },
    });
    if (!r.ok) {
      const testo = await r.text();
      let j = {};
      try { j = JSON.parse(testo); } catch { /* testo semplice */ }
      if (/relation .*records.* does not exist|Could not find the table/i.test(testo)) {
        throw new Error('Il database non è stato preparato: esegui lo script SQL indicato nelle Impostazioni.');
      }
      if (/bucket not found/i.test(testo)) throw new Error('Manca lo spazio file "allegati": esegui lo script SQL indicato nelle Impostazioni.');
      throw new Error(messaggioErrore(j, r.status) || testo);
    }
    return r;
  }

  const percorsoFile = (s, id, campo) => `${cfg.userId}/${s}/${encodeURIComponent(id)}/${campo}`;
  const firma = (b) => `${b.size}:${b.type}`;

  /* ---------- Invio ---------- */

  /** Prepara un record per il cloud: i file vengono caricati e sostituiti da un riferimento */
  async function perInvio(s, rec) {
    const dati = {};
    const caricati = { ...(rec._up || {}) };
    let nuovi = false;
    for (const [k, v] of Object.entries(rec)) {
      if (k === '_up') continue;
      if (v instanceof Blob) {
        const path = percorsoFile(s, rec.id, k);
        if (caricati[k] !== firma(v)) {
          await api(`/storage/v1/object/${BUCKET}/${path}`, {
            method: 'POST',
            headers: { 'x-upsert': 'true', 'Content-Type': v.type || 'application/octet-stream' },
            body: v,
          });
          caricati[k] = firma(v);
          nuovi = true;
        }
        dati[k] = { __file: path, type: v.type, size: v.size, name: v.name || undefined };
      } else dati[k] = v;
    }
    if (nuovi) {
      // annota sul record locale che i file sono già nel cloud (senza rimetterlo in coda)
      const attuale = await DB.get(s, rec.id);
      if (attuale) await DB.put(s, { ...attuale, _up: caricati }, { daSync: true });
    }
    return dati;
  }

  async function push() {
    const coda = (await DB.all('coda')).sort((a, b) => a.t - b.t);
    if (!coda.length) return 0;
    let inviati = 0;
    for (let i = 0; i < coda.length; i += 25) {
      const blocco = coda.slice(i, i + 25);
      const righe = [];
      const fileDaEliminare = [];
      for (const q of blocco) {
        if (q.deleted) {
          righe.push({ user_id: cfg.userId, store: q.store, id: q.rid, cantiere_id: q.cid || null, data: null, deleted: true });
          for (const campo of ['blob', 'thumb', 'allegato']) fileDaEliminare.push(percorsoFile(q.store, q.rid, campo));
          continue;
        }
        const rec = await DB.get(q.store, q.rid);
        if (!rec) continue; // non più presente: non si propaga nulla
        imposta('sync', `Invio ${i + righe.length + 1} di ${coda.length}…`);
        righe.push({ user_id: cfg.userId, store: q.store, id: q.rid, cantiere_id: q.cid || null, data: await perInvio(q.store, rec), deleted: false });
      }
      if (righe.length) {
        await api('/rest/v1/records?on_conflict=user_id,store,id', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(righe),
        });
      }
      if (fileDaEliminare.length) {
        await api(`/storage/v1/object/${BUCKET}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefixes: fileDaEliminare }),
        }).catch((e) => console.warn('Eliminazione file', e));
      }
      // toglie dalla coda solo le voci non modificate nel frattempo
      for (const q of blocco) {
        const ora = await DB.get('coda', q.id);
        if (ora && ora.t === q.t) await DB.del('coda', q.id, { daSync: true });
      }
      inviati += blocco.length;
    }
    return inviati;
  }

  /* ---------- Ricezione ---------- */

  async function scaricaFile(rif) {
    const r = await api(`/storage/v1/object/authenticated/${BUCKET}/${rif.__file}`);
    const b = await r.blob();
    const tipo = rif.type || b.type;
    if (rif.name) return new File([b], rif.name, { type: tipo });
    return b.type === tipo ? b : new Blob([b], { type: tipo });
  }

  async function applica(riga) {
    if (!DB.STORES.includes(riga.store)) return false;
    if (riga.store === 'impostazioni' && riga.id === DB.ID_SYNC) return false;
    const chiaveCoda = riga.store + ':' + riga.id;
    const locale = await DB.get(riga.store, riga.id);
    const inCoda = await DB.get('coda', chiaveCoda);
    const modRemota = riga.data?._mod || 0;
    if (inCoda) {
      // modifica locale non ancora inviata: vince la più recente
      if (inCoda.deleted || (locale && (locale._mod || 0) >= modRemota)) return false;
      await DB.del('coda', chiaveCoda, { daSync: true });
    }
    if (riga.deleted) {
      if (!locale) return false;
      if (riga.store === 'foto') fotoRevoca(riga.id);
      await DB.del(riga.store, riga.id, { daSync: true });
      return true;
    }
    if (locale && (locale._mod || 0) === modRemota && modRemota) return false; // già aggiornato
    const rec = {};
    const caricati = {};
    for (const [k, v] of Object.entries(riga.data || {})) {
      if (v && typeof v === 'object' && typeof v.__file === 'string') {
        const sig = `${v.size}:${v.type}`;
        const vecchio = locale?.[k];
        rec[k] = vecchio instanceof Blob && firma(vecchio) === sig ? vecchio : await scaricaFile(v);
        caricati[k] = sig;
      } else rec[k] = v;
    }
    rec._up = caricati;
    if (riga.store === 'foto') fotoRevoca(riga.id);
    await DB.put(riga.store, rec, { daSync: true });
    return true;
  }

  async function pull() {
    let cambiati = 0;
    let cursore = cfg.ultimoPull ? new Date(new Date(cfg.ultimoPull).getTime() - 5000).toISOString() : null;
    let ricevuti = 0;
    for (;;) {
      const filtro = cursore ? `&updated_at=gt.${encodeURIComponent(cursore)}` : '';
      const r = await api(`/rest/v1/records?select=store,id,data,deleted,updated_at&order=updated_at.asc&limit=${PAGINA}${filtro}`);
      const righe = await r.json();
      for (const riga of righe) {
        ricevuti++;
        imposta('sync', `Ricezione ${ricevuti}…`);
        if (await applica(riga)) cambiati++;
      }
      if (righe.length) {
        cursore = righe[righe.length - 1].updated_at;
        cfg.ultimoPull = cursore;
      }
      if (righe.length < PAGINA) break;
    }
    return cambiati;
  }

  /* ---------- Ciclo ---------- */

  function sincronizza() {
    if (!attivo()) return Promise.resolve(0);
    if (!navigator.onLine) { imposta('offline'); return Promise.resolve(0); }
    if (inCorso) return inCorso;
    inCorso = (async () => {
      imposta('sync', 'Sincronizzazione…');
      try {
        // prima si ricevono le modifiche degli altri dispositivi (così una modifica locale
        // più vecchia non sovrascrive quella più recente), poi si inviano le proprie
        const cambiati = await pull();
        await push();
        cfg.ultimaSync = Date.now();
        await salvaCfg();
        imposta('ok');
        if (cambiati && SYNC.onCambio) SYNC.onCambio(cambiati);
        return cambiati;
      } catch (e) {
        console.error(e);
        imposta(navigator.onLine ? 'errore' : 'offline', e.message);
        return 0;
      } finally {
        inCorso = null;
        if (attesa) { attesa = false; programma(1000); }
      }
    })();
    return inCorso;
  }

  let attesa = false;
  /** Sincronizza poco dopo una modifica locale (raggruppando le modifiche ravvicinate) */
  function programma(ms = 2500) {
    if (!attivo()) return;
    if (inCorso) { attesa = true; return; }
    clearTimeout(timer);
    timer = setTimeout(sincronizza, ms);
  }

  async function collega({ url, key, email, password }) {
    url = url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
    if (!/^https?:\/\//.test(url)) url = 'https://' + url;
    const j = await auth('password', { email: email.trim(), password }, url, key.trim());
    const precedente = cfg?.userId;
    cfg = { url, key: key.trim(), email: email.trim(), userId: j.user.id, ultimoPull: null };
    salvaToken(j);
    await salvaCfg();
    // controlla che il database sia stato preparato
    await api('/rest/v1/records?select=id&limit=1');
    if (precedente !== cfg.userId) await DB.accodaTutto();
    imposta('pronto');
    return sincronizza();
  }

  async function scollega() {
    if (cfg?.accessToken) {
      fetch(`${cfg.url}/auth/v1/logout`, { method: 'POST', headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.accessToken } }).catch(() => {});
    }
    cfg = { ...cfg, accessToken: '', refreshToken: '' };
    await salvaCfg();
    imposta('spento');
  }

  async function avvia() {
    await carica();
    DB.onModifica = () => programma();
    window.addEventListener('online', () => sincronizza());
    window.addEventListener('offline', () => attivo() && imposta('offline'));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizza(); });
    setInterval(() => { if (document.visibilityState === 'visible') sincronizza(); }, 60000);
    if (attivo()) sincronizza();
  }

  return {
    avvia, sincronizza, collega, scollega, attivo,
    get stato() { return stato; },
    get cfg() { return cfg; },
    ascolta: (f) => { ascoltatori.add(f); f(stato); },
    contaCoda: async () => (await DB.all('coda')).length,
    onCambio: null,
  };
})();
