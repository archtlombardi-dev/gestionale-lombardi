'use strict';
/* Archivio locale su IndexedDB: i dati (foto comprese) restano sul dispositivo */

const DB = (() => {
  const NOME = 'gestionale-cantieri';
  const STORES = ['cantieri', 'visite', 'foto', 'promemoria', 'forniture', 'sal', 'preventivi', 'fatture', 'impostazioni'];
  const COLLEGATI = ['visite', 'foto', 'promemoria', 'forniture', 'sal', 'preventivi', 'fatture'];
  let dbp = null;

  /* Apre l'archivio alla versione attuale e, se manca qualche contenitore
     (prima installazione o nuova versione dell'app), lo aggiorna creandolo. */
  function apriVersione(versione) {
    return new Promise((res, rej) => {
      const r = versione ? indexedDB.open(NOME, versione) : indexedDB.open(NOME);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const s of STORES) {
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
      if (STORES.some((s) => !db.objectStoreNames.contains(s))) {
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

  return {
    STORES,
    get: (s, id) => esegui(s, 'readonly', (t) => t.objectStore(s).get(id)),
    all: (s) => esegui(s, 'readonly', (t) => t.objectStore(s).getAll()),
    byCantiere: (s, cid) => esegui(s, 'readonly', (t) => t.objectStore(s).index('cantiereId').getAll(cid)),
    put: async (s, obj) => { await esegui(s, 'readwrite', (t) => t.objectStore(s).put(obj)); return obj; },
    del: (s, id) => esegui(s, 'readwrite', (t) => t.objectStore(s).delete(id)),

    async eliminaCantiere(cid) {
      await esegui(['cantieri', ...COLLEGATI], 'readwrite', (t) => {
        t.objectStore('cantieri').delete(cid);
        for (const s of COLLEGATI) {
          const st = t.objectStore(s);
          st.index('cantiereId').getAllKeys(cid).onsuccess = (e) => {
            for (const k of e.target.result) st.delete(k);
          };
        }
      });
    },

    async svuotaTutto() {
      await esegui(STORES, 'readwrite', (t) => { for (const s of STORES) t.objectStore(s).clear(); });
    },

    async inserisciMolti(s, lista) {
      if (!lista.length) return;
      await esegui(s, 'readwrite', (t) => { const st = t.objectStore(s); for (const o of lista) st.put(o); });
    },
  };
})();
