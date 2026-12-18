'use strict';
/* Fasi del cantiere e liste di controllo predefinite.
   Le voci si possono modificare liberamente per ogni cantiere dalla scheda "Fasi". */

const FASI = [
  {
    id: 'regolarita',
    nome: 'Verifica regolarità edilizia e urbanistica',
    breve: 'Regolarità edilizia',
    info: 'Ricostruzione dello stato legittimo dell\'unità immobiliare (art. 9-bis DPR 380/2001) e verifica di eventuali difformità.',
    checklist: [
      'Richiesta di accesso agli atti presso il Comune (precedenti edilizi)',
      'Visura catastale e planimetria catastale aggiornata',
      'Raccolta titoli edilizi pregressi (licenze, concessioni, condoni, CILA/SCIA)',
      'Verifica agibilità / abitabilità',
      'Confronto stato legittimo / stato di fatto',
      'Verifica tolleranze costruttive (art. 34-bis DPR 380/2001)',
      'Verifica vincoli (paesaggistico, storico-artistico, strumento urbanistico)',
      'Relazione di conformità o definizione dell\'eventuale sanatoria',
    ],
  },
  {
    id: 'rilievo',
    nome: 'Rilievo dello stato di fatto e progetto',
    breve: 'Rilievo e progetto',
    info: 'Sopralluogo, rilievo metrico e fotografico, sviluppo del progetto condiviso con il committente.',
    checklist: [
      'Sopralluogo e rilievo metrico',
      'Rilievo fotografico dello stato di fatto',
      'Restituzione grafica dello stato di fatto',
      'Verifica impianti esistenti e strutture',
      'Proposta progettuale e condivisione con il committente',
      'Verifica regolamento condominiale (eventuale assenso assemblea)',
      'Computo metrico estimativo / richiesta preventivi',
      'Progetto definitivo (stato di fatto, progetto, comparativa gialli e rossi)',
    ],
  },
  {
    id: 'pratica',
    nome: 'Presentazione della pratica edilizia',
    breve: 'Pratica edilizia',
    info: 'Individuazione del titolo abilitativo e deposito presso lo Sportello Unico per l\'Edilizia.',
    checklist: [
      'Individuazione del titolo (CILA / SCIA / PdC / edilizia libera)',
      'Delega e documenti del committente (documento d\'identità, titolo di proprietà)',
      'Relazione tecnica asseverata',
      'Elaborati grafici',
      'Documentazione fotografica',
      'Dati impresa: DURC, dichiarazione organico medio, visura camerale',
      'Notifica preliminare ASL / Ispettorato del Lavoro (se dovuta)',
      'Versamento diritti di segreteria',
      'Deposito della pratica sul portale SUE',
      'Ricevuta di protocollo e numero pratica',
      'Eventuali integrazioni richieste dal Comune',
    ],
  },
  {
    id: 'inizio',
    nome: 'Inizio lavori e avvisi condominiali',
    breve: 'Inizio lavori',
    info: 'Comunicazioni e avvisi da predisporre prima dell\'apertura del cantiere. Gli avvisi si generano dalla scheda "Documenti".',
    checklist: [
      'Comunicazione di inizio lavori (se non contestuale alla pratica)',
      'Comunicazione all\'amministratore di condominio',
      'Avviso di inizio lavori in bacheca condominiale',
      'Cartello di cantiere esposto',
      'Concordare orari dei lavori rumorosi (regolamento condominiale/comunale)',
      'Protezione parti comuni (androne, scale, ascensore)',
      'Occupazione suolo pubblico / ponteggi (se necessaria)',
      'Verifica POS dell\'impresa / PSC (sicurezza)',
      'Verbale di consegna dei lavori all\'impresa',
    ],
  },
  {
    id: 'esecutivi',
    nome: 'Progetti esecutivi',
    breve: 'Progetti esecutivi',
    info: 'Elaborati di dettaglio per l\'esecuzione e approvazione di materiali e finiture.',
    checklist: [
      'Esecutivo impianto elettrico',
      'Esecutivo impianto idrico-sanitario',
      'Esecutivo impianto termico / climatizzazione',
      'Particolari costruttivi',
      'Abaco serramenti e porte',
      'Scelta finiture (pavimenti, rivestimenti, sanitari)',
      'Approvazione schede tecniche dei materiali',
    ],
  },
  {
    id: 'dl',
    nome: 'Direzione lavori, verbali e SAL',
    breve: 'Direzione lavori',
    info: 'Visite periodiche, verbali di cantiere, verifica dello stato di avanzamento e contabilità.',
    checklist: [
      'Visite periodiche di cantiere con verbale',
      'Verifica avanzamento rispetto al cronoprogramma',
      'Contabilità lavori e stati di avanzamento (SAL)',
      'Gestione varianti (eventuale variante in corso d\'opera)',
      'Ordini di servizio all\'impresa',
      'Verifica opere prima delle chiusure (tracce, massetti, controsoffitti)',
    ],
  },
  {
    id: 'forniture',
    nome: 'Forniture e consegne in cantiere',
    breve: 'Forniture',
    info: 'Programmazione degli ordini e controllo delle consegne (si gestiscono dalla scheda "Forniture").',
    checklist: [
      'Programmazione ordini materiali',
      'Coordinamento consegne con il condominio (accessi, ascensore, orari)',
      'Controllo DDT e quantità consegnate',
      'Verifica conformità materiali (marcatura CE, schede tecniche)',
      'Gestione resi e contestazioni',
    ],
  },
  {
    id: 'finelavori',
    nome: 'Fine lavori e conformità impianti',
    breve: 'Fine lavori',
    info: 'Raccolta delle dichiarazioni di conformità degli impianti (DM 37/2008) e della documentazione finale.',
    checklist: [
      'Sopralluogo finale e verbale di ultimazione lavori',
      'Dichiarazione di conformità impianto elettrico (DM 37/2008)',
      'Dichiarazione di conformità impianto idrico-sanitario',
      'Dichiarazione di conformità impianto gas',
      'Dichiarazione di conformità impianto termico / climatizzazione',
      'Libretto di impianto e registrazione catasto impianti termici',
      'Attestato di Prestazione Energetica (APE), se dovuto',
      'Aggiornamento catastale (DOCFA)',
      'Rilievo fotografico finale',
    ],
  },
  {
    id: 'comune',
    nome: 'Comunicazione di fine lavori al Comune',
    breve: 'Chiusura pratica',
    info: 'Deposito della fine lavori e chiusura del fascicolo.',
    checklist: [
      'Comunicazione di fine lavori',
      'Allegati: ricevuta variazione catastale e dichiarazioni di conformità',
      'Segnalazione Certificata di Agibilità (SCA), se dovuta',
      'Ricevuta di protocollo della fine lavori',
      'Consegna della documentazione al committente',
      'Archiviazione del fascicolo',
    ],
  },
];
const FASI_ID = Object.fromEntries(FASI.map((f) => [f.id, f]));

const STATI_FASE = {
  da_iniziare: 'Da iniziare',
  in_corso: 'In corso',
  completata: 'Completata',
  non_necessaria: 'Non necessaria',
};
const STATI_CANTIERE = { attivo: 'Attivo', sospeso: 'Sospeso', concluso: 'Concluso' };
const TIPI_FOTO = {
  lavorazione: 'Lavorazione eseguita',
  criticita: 'Criticità',
  stato_fatto: 'Stato di fatto',
  fornitura: 'Fornitura / materiale',
  altro: 'Altro',
};
const STATI_FORNITURA = {
  da_ordinare: 'Da ordinare',
  ordinato: 'Ordinato',
  consegnato: 'Consegnato',
  contestato: 'Contestato',
};
const TIPI_PRATICA = {
  '': '—',
  CILA: 'CILA',
  CILAS: 'CILAS (Superbonus)',
  SCIA: 'SCIA',
  'SCIA alt. PdC': 'SCIA alternativa al Permesso di Costruire',
  PdC: 'Permesso di Costruire',
  'Edilizia libera': 'Edilizia libera',
  Sanatoria: 'Sanatoria / accertamento di conformità',
  Altro: 'Altro',
};

function nuoveFasi() {
  return FASI.map((f) => ({
    id: f.id,
    stato: 'da_iniziare',
    dataInizio: '',
    dataFine: '',
    note: '',
    checklist: f.checklist.map((t) => ({ id: uid(), testo: t, fatto: false })),
  }));
}

function faseCorrente(c) {
  return c.fasi.find((f) => f.stato !== 'completata' && f.stato !== 'non_necessaria') || null;
}
function avanzamento(c) {
  let tot = 0, fatti = 0;
  for (const f of c.fasi) {
    if (f.stato === 'non_necessaria') continue;
    if (f.stato === 'completata') { tot += f.checklist.length || 1; fatti += f.checklist.length || 1; continue; }
    tot += f.checklist.length;
    fatti += f.checklist.filter((x) => x.fatto).length;
  }
  return tot ? Math.round((fatti / tot) * 100) : 0;
}
function nomeFase(id) {
  return FASI_ID[id]?.nome || '';
}

const STATI_PREVENTIVO = { bozza: 'Bozza', inviato: 'Inviato', accettato: 'Accettato', rifiutato: 'Rifiutato' };

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
/** Importi di un documento: cassa previdenziale e IVA sull'imponibile, ritenuta d'acconto sul solo compenso */
function calcolaImporti(imponibile, x) {
  const imp = round2(imponibile);
  const cassa = round2(imp * (Number(x.cassaPerc) || 0) / 100);
  const iva = round2((imp + cassa) * (Number(x.ivaPerc) || 0) / 100);
  const totale = round2(imp + cassa + iva);
  const ritenuta = round2(imp * (Number(x.ritenutaPerc) || 0) / 100);
  return { imp, cassa, iva, totale, ritenuta, netto: round2(totale - ritenuta) };
}
const imponibilePreventivo = (p) => round2((p.voci || []).reduce((s, v) => s + (Number(v.importo) || 0), 0));
/** Il preventivo di riferimento: l'ultimo accettato, altrimenti l'ultimo non rifiutato */
function preventivoRiferimento(lista) {
  const ord = [...lista].sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.creato || 0) - (a.creato || 0));
  return ord.find((p) => p.stato === 'accettato') || ord.find((p) => p.stato !== 'rifiutato') || null;
}
