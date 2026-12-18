'use strict';
/* Archivio locale su IndexedDB: i dati (foto comprese) restano sul dispositivo */

const DB = (() => {
  const NOME = 'gestionale-cantieri';
  const STORES = ['cantieri', 'visite', 'foto', 'promemoria', 'forniture', 'sal', 'preventivi', 'fatture', 'impostazioni'];
  const COLLEGATI = ['visite', 'foto', 'promemoria', 'forniture', 'sal', 'preventivi', 'fatture'];
  // "coda": modifiche locali ancora da inviare al cloud (non fa parte dei dati)
  const TUTTI = [...STORES, 'coda'];
  const ID_SYNC = 'sync'; // configurazione della sincronizzazione: resta solo su questo dispositivo
  let dbp = null;
  let onModifica = null;

  /* Apre l'archivio alla versione attuale e, se manca qualche contenitore
     (prima installazione o nuova versione dell'app), lo aggiorna creandolo. */
  function apriVersione(versione) {
    return new Promise((res, rej) => {
      const r = versione ? indexedDB.open(NOME, versione) : indexedDB.open(NOME);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const s of TUTTI) {
          if (!db.objectStoreNames.contains(s)) {
            const st = db.createObjectStore(s, { keyPath: 'id' });
            if (COLLEGATI.includes(s)) st.createIndex('cantiereId', 'cantiereId');
          }
        }
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('Archivio bloccato: chiudi le altre schede del gestionale e ricarica.'));
    });
  }
  function apri() {
    if (dbp) return dbp;
    dbp = (async () => {
      let db = await apriVersione();
      if (TUTTI.some((s) => !db.objectStoreNames.contains(s))) {
        const v = db.version + 1;
        db.close();
        db = await apriVersione(v);
      }
      // se un'altra scheda aggiorna l'archivio, questa si ricarica
      db.onversionchange = () => { db.close(); location.reload(); };
      return db;
    })();
    dbp.catch(() => { dbp = null; });
    return dbp;
  }

  async function esegui(stores, modo, fn) {
    const db = await apri();
    return new Promise((res, rej) => {
      const t = db.transaction(stores, modo);
      let out;
      const r = fn(t);
      if (r && 'onsuccess' in r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Operazione annullata (spazio esaurito?)'));
    });
  }

  const daTracciare = (s, id, opt) => !opt?.daSync && !(s === 'impostazioni' && id === ID_SYNC);
  const voceCoda = (s, rec, id, eliminato) => ({
    id: s + ':' + id, store: s, rid: id, deleted: eliminato, t: Date.now(),
    cid: rec ? (rec.cantiereId || (s === 'cantieri' ? rec.id : '')) : '',
  });
  const notifica = () => { if (onModifica) try { onModifica(); } catch (e) { console.error(e); } };

  return {
    STORES,
    ID_SYNC,
    set onModifica(fn) { onModifica = fn; },
    get: (s, id) => esegui(s, 'readonly', (t) => t.objectStore(s).get(id)),
    all: (s) => esegui(s, 'readonly', (t) => t.objectStore(s).getAll()),
    byCantiere: (s, cid) => esegui(s, 'readonly', (t) => t.objectStore(s).index('cantiereId').getAll(cid)),

    /** opt.daSync: modifica che arriva dal cloud, da non rimandare indietro */
    async put(s, obj, opt) {
      const traccia = daTracciare(s, obj.id, opt);
      if (traccia) obj._mod = Date.now();
      await esegui(traccia ? [s, 'coda'] : s, 'readwrite', (t) => {
        if (traccia) t.objectStore('coda').put(voceCoda(s, obj, obj.id, false));
        return t.objectStore(s).put(obj);
      });
      if (traccia) notifica();
      return obj;
    },
    async del(s, id, opt) {
      const traccia = daTracciare(s, id, opt);
      await esegui(traccia ? [s, 'coda'] : s, 'readwrite', (t) => {
        if (traccia) t.objectStore('coda').put(voceCoda(s, null, id, true));
        return t.objectStore(s).delete(id);
      });
      if (traccia) notifica();
    },

    async eliminaCantiere(cid) {
      await esegui(['cantieri', 'coda', ...COLLEGATI], 'readwrite', (t) => {
        const coda = t.objectStore('coda');
        t.objectStore('cantieri').delete(cid);
        coda.put(voceCoda('cantieri', null, cid, true));
        for (const s of COLLEGATI) {
          const st = t.objectStore(s);
          st.index('cantiereId').getAllKeys(cid).onsuccess = (e) => {
            for (const k of e.target.result) { st.delete(k); coda.put(voceCoda(s, null, k, true)); }
          };
        }
      });
      notifica();
    },

    /** Svuota i dati di questo dispositivo (non il cloud); conserva il collegamento al cloud */
    async svuotaTutto() {
      const sync = await this.get('impostazioni', ID_SYNC);
      await esegui(TUTTI, 'readwrite', (t) => {
        for (const s of TUTTI) t.objectStore(s).clear();
        if (sync) t.objectStore('impostazioni').put(sync);
      });
    },

    async inserisciMolti(s, lista, opt) {
      if (!lista.length) return;
      const ora = Date.now();
      await esegui([s, 'coda'], 'readwrite', (t) => {
        const st = t.objectStore(s), coda = t.objectStore('coda');
        for (const o of lista) {
          if (daTracciare(s, o.id, opt)) { o._mod = ora; coda.put(voceCoda(s, o, o.id, false)); }
          st.put(o);
        }
      });
      if (!opt?.daSync) notifica();
    },

    /** Mette in coda tutti i dati presenti (primo collegamento al cloud) */
    async accodaTutto() {
      await esegui(TUTTI, 'readwrite', (t) => {
        const coda = t.objectStore('coda');
        for (const s of STORES) {
          t.objectStore(s).getAll().onsuccess = (e) => {
            for (const o of e.target.result) if (daTracciare(s, o.id)) coda.put(voceCoda(s, o, o.id, false));
          };
        }
      });
    },
  };
})();
