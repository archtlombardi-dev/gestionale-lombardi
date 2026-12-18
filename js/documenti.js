'use strict';
/* Generazione dei documenti stampabili (verbali, avvisi, cartello, report).
   Tutti i documenti sono modificabili a video prima della stampa / salvataggio in PDF. */

const DOC = (() => {
  const nomeDL = (imp) => [imp.titolo, imp.nome].filter(Boolean).join(' ') || '____________________';

  /* Carta intestata: logo in alto, filigrana e fascia con i recapiti in basso.
     In stampa intestazione e fascia si ripetono su ogni pagina. */
  function carta(html, imp) {
    const col = (righe) => `<div class="cf-col">${righe.filter(Boolean).map(esc).join('<br>') || '&nbsp;'}</div>`;
    const etich = (coppie) => `<div class="cf-col"><table>${coppie.filter(([, v]) => v).map(([l, v]) => `<tr><td class="cf-l">${l}</td><td>${esc(v)}</td></tr>`).join('')}</table></div>`;
    const fascia = `<div class="cf-fascia">
        ${col([imp.indirizzo, [imp.citta, imp.cap].filter(Boolean).join(' ')])}
        ${etich([['mail', imp.email], ['pec', imp.pec]])}
        ${etich([['tel', imp.tel], ['cell', imp.cell]])}
      </div>`;
    return `<img class="cf-filigrana" src="icons/filigrana.png" alt="">
      <div class="cf-piede">${fascia}</div>
      <table class="cf"><thead><tr><td><div class="cf-testa"><img src="icons/logo-oriz.png" alt="Tiziana Lombardi architetto"></div></td></tr></thead>
      <tfoot><tr><td><div class="cf-spazio"></div></td></tr></tfoot>
      <tbody><tr><td class="cf-corpo">${html}</td></tr></tbody></table>`;
  }

  function unita(c) {
    return [c.scala && 'scala ' + c.scala, c.piano && 'piano ' + c.piano, c.interno && 'int. ' + c.interno].filter(Boolean).join(', ');
  }
  function ubicazione(c) {
    const u = unita(c);
    return [c.indirizzo, c.comune].filter(Boolean).join(', ') + (u ? ' – ' + u : '');
  }
  function catasto(c) {
    return [c.foglio && 'Fg. ' + c.foglio, c.particella && 'Part. ' + c.particella, c.subalterno && 'Sub. ' + c.subalterno].filter(Boolean).join(' – ');
  }
  function titoloEdilizio(c) {
    if (!c.tipoPratica) return '';
    return [c.tipoPratica, c.numeroPratica && 'n. ' + c.numeroPratica, c.protocollo && 'prot. ' + c.protocollo,
      c.dataPresentazione && 'del ' + fmtData(c.dataPresentazione)].filter(Boolean).join(' ');
  }
  function riga(label, val) {
    return val ? `<tr><th>${esc(label)}</th><td>${esc(val)}</td></tr>` : '';
  }
  function tabellaCantiere(c, imp, extra = []) {
    return `<table class="doc-dati">
      ${riga('Cantiere', c.nome)}
      ${riga('Ubicazione', ubicazione(c))}
      ${riga('Dati catastali', catasto(c))}
      ${riga('Committente', c.committente)}
      ${riga('Titolo edilizio', titoloEdilizio(c))}
      ${riga('Impresa esecutrice', c.impresa)}
      ${riga('Direttore dei Lavori', [nomeDL(imp), imp.ordine].filter(Boolean).join(' – '))}
      ${extra.map(([l, v]) => riga(l, v)).join('')}
    </table>`;
  }
  function firme(lista) {
    return `<div class="doc-firme">${lista.map((l) => `<div><div>${esc(l)}</div><div class="linea"></div></div>`).join('')}</div>`;
  }
  function luogoData(imp, data) {
    return `<p class="doc-data">${esc(imp.citta || '')}${imp.citta ? ', ' : ''}${fmtData(data || oggiISO())}</p>`;
  }
  function sezione(n, titolo, testo) {
    return `<h3>${n}. ${esc(titolo)}</h3><div class="doc-testo">${testo ? nl2br(testo) : '<em>Nulla da segnalare.</em>'}</div>`;
  }
  function grigliaFoto(foto) {
    if (!foto.length) return '';
    return `<div class="doc-foto">${foto.map((f, i) => `<figure>
        <img src="${fotoSrc(f)}" alt="">
        <figcaption><strong>Foto ${i + 1}</strong>${f.tipo ? ` – ${esc(TIPI_FOTO[f.tipo] || f.tipo)}` : ''}${f.data ? ` (${fmtData(f.data)})` : ''}${f.didascalia ? `<br>${esc(f.didascalia)}` : ''}</figcaption>
      </figure>`).join('')}</div>`;
  }

  /* ---------- Verbale di visita in cantiere ---------- */
  function verbale({ c, v, foto, promAperti, imp }) {
    const promTesto = promAperti.length
      ? promAperti.map((p) => '• ' + p.testo + (p.scadenza ? ` (entro il ${fmtData(p.scadenza)})` : '')).join('\n')
      : '';
    const crit = foto.filter((f) => f.tipo === 'criticita').length;
    return `      <h1>Verbale di visita in cantiere n. ${esc(v.numero)}</h1>
      ${tabellaCantiere(c, imp)}
      <p class="doc-testo">In data <strong>${fmtDataLunga(v.data)}</strong>${v.ora ? ` alle ore <strong>${esc(v.ora)}</strong>` : ''},
      il sottoscritto ${esc(nomeDL(imp))}, in qualità di Direttore dei Lavori, si è recato presso il cantiere in oggetto
      per effettuare un sopralluogo di verifica dell'andamento dei lavori.</p>
      <table class="doc-dati">
        ${riga('Fase dei lavori', nomeFase(v.faseId))}
        ${riga('Condizioni meteo', v.meteo)}
      </table>
      <h3>Presenti</h3><div class="doc-testo">${nl2br(v.presenti) || '<em>—</em>'}</div>
      ${sezione(1, 'Lavorazioni eseguite e stato di avanzamento', v.lavorazioni)}
      ${sezione(2, 'Criticità riscontrate', v.criticita)}
      ${sezione(3, 'Disposizioni impartite', v.disposizioni)}
      ${sezione(4, 'Punti da verificare nel prossimo sopralluogo', promTesto)}
      ${v.note ? sezione(5, 'Note', v.note) : ''}
      ${foto.length ? `<h3 class="nuova-pagina-se-serve">Documentazione fotografica</h3>
        <p class="doc-testo piccolo">${foto.length} fotografie${crit ? `, di cui ${crit} relative a criticità` : ''}.</p>${grigliaFoto(foto)}` : ''}
      <p class="doc-testo">Del che si è redatto il presente verbale che, letto e confermato, viene sottoscritto dai presenti.</p>
      ${luogoData(imp, v.data)}
      ${firme(['Il Direttore dei Lavori', 'L\'Impresa', 'Il Committente'])}`;
  }

  /* ---------- Avviso di inizio lavori per i condomini ---------- */
  function avvisoCondomini({ c, imp }) {
    const u = unita(c);
    return `<div class="avviso-doc">
      <p class="doc-dest">Al Condominio ${esc(c.condominio || '')}<br>${esc([c.indirizzo, c.comune].filter(Boolean).join(' – '))}<br>
      Alla cortese attenzione dei Sigg. Condomini<br>e p.c. all'Amministratore ${esc(c.amministratore || '')}</p>
      <h1 class="avviso-titolo">Avviso di inizio lavori</h1>
      <p class="doc-testo">Si comunica che a partire dal giorno <strong>${c.dataInizioLavori ? fmtDataLunga(c.dataInizioLavori) : '________________'}</strong>
      avranno inizio i lavori di <strong>${esc(c.descrizione || 'ristrutturazione edilizia')}</strong>
      presso l'unità immobiliare ${u ? `posta in ${esc(u)}` : 'sita nello stabile'}${c.committente ? `, di proprietà di ${esc(c.committente)}` : ''}.</p>
      ${titoloEdilizio(c) ? `<p class="doc-testo">I lavori sono eseguiti in forza di <strong>${esc(titoloEdilizio(c))}</strong> depositata presso il Comune di ${esc(c.comune || '________')}.</p>` : ''}
      <table class="doc-dati">
        ${riga('Durata prevista', c.durata ? `circa ${c.durata} giorni` : '')}
        ${riga('Fine lavori prevista', fmtData(c.dataFinePrevista))}
        ${riga('Orari delle lavorazioni', c.orari)}
        ${riga('Impresa esecutrice', [c.impresa, c.referenteImpresa, c.telImpresa && 'tel. ' + c.telImpresa].filter(Boolean).join(' – '))}
        ${riga('Direzione dei Lavori', [nomeDL(imp), imp.tel && 'tel. ' + imp.tel].filter(Boolean).join(' – '))}
      </table>
      <p class="doc-testo">Le lavorazioni più rumorose verranno concentrate negli orari consentiti dal regolamento condominiale e comunale.
      Le parti comuni interessate dal passaggio di materiali e operai verranno protette e pulite quotidianamente.</p>
      <p class="doc-testo">Ci scusiamo anticipatamente per l'eventuale disagio e restiamo a disposizione per qualsiasi necessità o segnalazione.</p>
      ${luogoData(imp)}
      ${firme(['La Proprietà', 'Il Direttore dei Lavori'])}
    </div>`;
  }

  /* ---------- Comunicazione all'amministratore ---------- */
  function letteraAmministratore({ c, imp }) {
    return `      <p class="doc-dest">Spett.le Amministratore<br><strong>${esc(c.amministratore || '________________')}</strong><br>
      Condominio ${esc(c.condominio || '')} – ${esc([c.indirizzo, c.comune].filter(Boolean).join(', '))}
      ${c.emailAmministratore ? `<br>${esc(c.emailAmministratore)}` : ''}</p>
      <p class="doc-testo"><strong>Oggetto:</strong> comunicazione di inizio lavori presso l'unità immobiliare ${esc(unita(c) || '')} – proprietà ${esc(c.committente || '')}.</p>
      <p class="doc-testo">Con la presente, in qualità di Direttore dei Lavori incaricato dalla proprietà, si comunica che dal giorno
      <strong>${c.dataInizioLavori ? fmtData(c.dataInizioLavori) : '__________'}</strong> avranno inizio i lavori di
      ${esc(c.descrizione || 'ristrutturazione edilizia')}, con durata prevista di ${c.durata ? `circa ${esc(c.durata)} giorni` : '______ giorni'}.</p>
      <table class="doc-dati">
        ${riga('Titolo edilizio', titoloEdilizio(c))}
        ${riga('Impresa esecutrice', c.impresa)}
        ${riga('Referente impresa', [c.referenteImpresa, c.telImpresa].filter(Boolean).join(' – '))}
        ${riga('Coordinatore sicurezza', c.coordinatoreSicurezza)}
        ${riga('Orari delle lavorazioni', c.orari)}
      </table>
      <p class="doc-testo">Si chiede cortesemente di:</p>
      <ul class="doc-lista">
        <li>esporre in bacheca l'allegato avviso ai condomini;</li>
        <li>indicare eventuali prescrizioni del regolamento condominiale su orari e utilizzo delle parti comuni;</li>
        <li>autorizzare l'utilizzo dell'ascensore / montacarichi per il trasporto dei materiali, previa protezione;</li>
        <li>indicare le modalità per il deposito temporaneo dei materiali e il posizionamento dell'eventuale contenitore per macerie.</li>
      </ul>
      <p class="doc-testo">Si allegano: copia del titolo edilizio, avviso ai condomini, DURC e polizza assicurativa RC dell'impresa.</p>
      <p class="doc-testo">Distinti saluti.</p>
      ${luogoData(imp)}
      ${firme(['Il Direttore dei Lavori'])}`;
  }

  /* ---------- Cartello di cantiere ---------- */
  function cartello({ c, imp }) {
    const r = (l, v) => `<tr><th>${esc(l)}</th><td>${esc(v || '')}</td></tr>`;
    return `<div class="cartello">
      <div class="cartello-titolo">Comune di ${esc(c.comune || '________________')}</div>
      <div class="cartello-sotto">Cantiere edile</div>
      <table>
        ${r('Opere', c.descrizione || c.nome)}
        ${r('Ubicazione', ubicazione(c))}
        ${r('Titolo edilizio', titoloEdilizio(c))}
        ${r('Committente', c.committente)}
        ${r('Progettista', nomeDL(imp))}
        ${r('Direttore dei Lavori', nomeDL(imp))}
        ${r('Coordinatore per la sicurezza', c.coordinatoreSicurezza)}
        ${r('Impresa esecutrice', c.impresa)}
        ${r('Responsabile di cantiere', c.referenteImpresa)}
        ${r('Data inizio lavori', fmtData(c.dataInizioLavori))}
        ${r('Data prevista fine lavori', fmtData(c.dataFinePrevista))}
        ${r('Importo lavori', fmtEuro(c.importo))}
      </table>
    </div>`;
  }

  /* ---------- Report fotografico ---------- */
  function reportFoto({ c, foto, imp, titolo = 'Documentazione fotografica' }) {
    const ord = [...foto].sort((a, b) => (a.data || '').localeCompare(b.data || '') || (a.creato || 0) - (b.creato || 0));
    return `      <h1>${esc(titolo)}</h1>
      ${tabellaCantiere(c, imp)}
      ${ord.length ? grigliaFoto(ord) : '<p><em>Nessuna fotografia.</em></p>'}
      ${luogoData(imp)}
      ${firme(['Il Direttore dei Lavori'])}`;
  }

  /* ---------- Relazione sullo stato del cantiere ---------- */
  function statoCantiere({ c, visite, prom, forn, sal, imp }) {
    const salOrd = [...sal].sort((a, b) => (a.numero || 0) - (b.numero || 0));
    const totSal = salOrd.reduce((s, x) => s + (Number(x.importo) || 0), 0);
    const aperti = prom.filter((p) => !p.fatto);
    return `      <h1>Relazione sullo stato del cantiere</h1>
      ${tabellaCantiere(c, imp, [['Avanzamento complessivo', avanzamento(c) + '%'], ['Data inizio lavori', fmtData(c.dataInizioLavori)], ['Fine lavori prevista', fmtData(c.dataFinePrevista)]])}
      <h3>Fasi</h3>
      <table class="doc-tab">
        <thead><tr><th>Fase</th><th>Stato</th><th>Attività</th><th>Date</th></tr></thead>
        <tbody>${c.fasi.map((f) => `<tr>
          <td>${esc(nomeFase(f.id))}</td><td>${STATI_FASE[f.stato]}</td>
          <td>${f.checklist.filter((x) => x.fatto).length}/${f.checklist.length}</td>
          <td>${[f.dataInizio && 'dal ' + fmtData(f.dataInizio), f.dataFine && 'al ' + fmtData(f.dataFine)].filter(Boolean).join(' ')}</td></tr>`).join('')}
        </tbody></table>
      <h3>Visite in cantiere</h3>
      ${visite.length ? `<table class="doc-tab"><thead><tr><th>N.</th><th>Data</th><th>Lavorazioni</th><th>Criticità</th></tr></thead><tbody>
        ${[...visite].sort((a, b) => (a.numero || 0) - (b.numero || 0)).map((v) => `<tr><td>${esc(v.numero)}</td><td>${fmtData(v.data)}</td><td>${nl2br(v.lavorazioni)}</td><td>${nl2br(v.criticita)}</td></tr>`).join('')}
        </tbody></table>` : '<p><em>Nessuna visita registrata.</em></p>'}
      ${salOrd.length ? `<h3>Stati di avanzamento lavori</h3><table class="doc-tab"><thead><tr><th>SAL</th><th>Data</th><th>Descrizione</th><th>%</th><th>Importo</th></tr></thead><tbody>
        ${salOrd.map((s) => `<tr><td>${esc(s.numero)}</td><td>${fmtData(s.data)}</td><td>${esc(s.descrizione)}</td><td>${s.percentuale !== '' ? esc(s.percentuale) + '%' : ''}</td><td>${fmtEuro(s.importo)}</td></tr>`).join('')}
        <tr><th colspan="4">Totale</th><th>${fmtEuro(totSal)}</th></tr></tbody></table>` : ''}
      ${forn.length ? `<h3>Forniture</h3><table class="doc-tab"><thead><tr><th>Materiale</th><th>Fornitore</th><th>Stato</th><th>Consegna</th></tr></thead><tbody>
        ${forn.map((f) => `<tr><td>${esc(f.materiale)}${f.quantita ? ` (${esc(f.quantita)})` : ''}</td><td>${esc(f.fornitore)}</td><td>${STATI_FORNITURA[f.stato] || ''}</td><td>${fmtData(f.dataConsegna || f.dataPrevista)}</td></tr>`).join('')}
        </tbody></table>` : ''}
      <h3>Punti ancora da verificare</h3>
      ${aperti.length ? `<ul class="doc-lista">${aperti.map((p) => `<li>${esc(p.testo)}${p.scadenza ? ` – entro il ${fmtData(p.scadenza)}` : ''}</li>`).join('')}</ul>` : '<p><em>Nessuno.</em></p>'}
      ${luogoData(imp)}
      ${firme(['Il Direttore dei Lavori'])}`;
  }

  /* ---------- Elenco documentazione di fine lavori ---------- */
  function fineLavori({ c, imp }) {
    const fasi = c.fasi.filter((f) => f.id === 'finelavori' || f.id === 'comune');
    return `      <h1>Documentazione di fine lavori</h1>
      ${tabellaCantiere(c, imp, [['Data inizio lavori', fmtData(c.dataInizioLavori)], ['Data fine lavori', fmtData(c.dataFineLavori)]])}
      ${fasi.map((f) => `<h3>${esc(nomeFase(f.id))}</h3>
        <table class="doc-tab"><thead><tr><th style="width:2.2em"></th><th>Documento / adempimento</th><th>Data</th></tr></thead><tbody>
        ${f.checklist.map((x) => `<tr><td class="c">${x.fatto ? '☑' : '☐'}</td><td>${esc(x.testo)}</td><td>${fmtData(x.data)}</td></tr>`).join('')}
        </tbody></table>${f.note ? `<div class="doc-testo piccolo">${nl2br(f.note)}</div>` : ''}`).join('')}
      ${luogoData(imp)}
      ${firme(['Il Direttore dei Lavori'])}`;
  }

  return { carta, verbale, avvisoCondomini, letteraAmministratore, cartello, reportFoto, statoCantiere, fineLavori, ubicazione, titoloEdilizio, nomeDL };
})();
