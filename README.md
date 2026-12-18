# Gestionale Cantieri

Web app per seguire i cantieri dall'apertura alla chiusura della pratica. Si aggiorna subito dopo ogni visita in cantiere, anche dal telefono e senza connessione.

## Cosa fa

- **Una cartella per ogni cantiere**: dati dell'immobile, del committente, del condominio e dell'amministratore, della pratica edilizia e dell'impresa.
- **Le 9 fasi del lavoro**, ognuna con la sua lista di controllo già compilata (si può modificare):
  1. Verifica della regolarità edilizia e urbanistica
  2. Rilievo dello stato di fatto e progetto
  3. Presentazione della pratica edilizia
  4. Inizio lavori e avvisi condominiali
  5. Progetti esecutivi
  6. Direzione lavori, verbali e SAL
  7. Forniture e consegne in cantiere
  8. Fine lavori e dichiarazioni di conformità degli impianti
  9. Comunicazione di fine lavori al Comune
- **Visite in cantiere**: lavorazioni eseguite, criticità, disposizioni all'impresa, presenti, meteo e foto scattate sul posto (classificate come lavorazione, criticità, stato di fatto…). Durante la visita si spuntano i punti verificati e si aggiungono quelli da controllare la volta successiva.
- **Verbale di cantiere generato in automatico** da ogni visita, con documentazione fotografica numerata e spazio per le firme.
- **Promemoria "da verificare"** per cantiere, con scadenze. In prima pagina c'è l'elenco di tutti quelli ancora aperti.
- **Forniture** (ordini, consegne previste ed effettive, DDT, ritardi) e **SAL** (percentuale e importi).
- **Documenti pronti da stampare o salvare in PDF**: avviso di inizio lavori ai condomini, lettera all'amministratore, cartello di cantiere, report fotografico, relazione sullo stato del cantiere, elenco della documentazione di fine lavori. Prima di stampare si può correggere il testo direttamente nell'anteprima.

## Come si usa

1. Apri l'app e vai in **Impostazioni**: inserisci i tuoi dati professionali, che finiranno nell'intestazione di verbali e lettere.
2. **+ Nuovo cantiere**: compila i dati che hai. Il resto si può aggiungere in seguito.
3. Dopo ogni sopralluogo premi **Nuova visita**, scatta le foto, scrivi lavorazioni e criticità, poi **Salva e genera verbale**.
4. Nell'anteprima del verbale premi **Stampa / Salva PDF**.

Sul telefono puoi aggiungere l'app alla schermata Home, così si apre come un'app normale e funziona anche senza rete:
- su iPhone apri il menu **Condividi** e scegli **Aggiungi alla schermata Home**;
- su Android apri il menu **⋮** e scegli **Installa app**.

## Dove sono salvati i dati

Dati e foto restano **sul dispositivo**, nell'archivio del browser. Non vengono inviati a nessun server. Le foto vengono ridotte in automatico (circa 300–500 KB ciascuna).

Questo comporta due cose:
- **Fai backup regolari** da *Impostazioni → Esporta backup*. Il file `.json` contiene anche le foto. Se cancelli i dati del browser senza un backup, i cantieri vanno persi.
- Per passare i cantieri da un dispositivo all'altro (ad esempio dal telefono al PC dello studio), esporta il backup da uno e usa *Ripristina da backup* sull'altro. La modalità "Unisci" aggiorna i cantieri senza cancellare gli altri.

## Pubblicazione

L'app è fatta solo di file statici (HTML, CSS e JavaScript) e non ha bisogno di nessuna installazione. Per usarla dal telefono va pubblicata su un indirizzo web, ad esempio con GitHub Pages:
*Settings → Pages → Deploy from a branch → `main` / root*.

Per provarla sul computer:

```bash
python3 -m http.server 8000
```

Poi apri http://localhost:8000.

## Struttura

```
index.html            pagina principale
css/style.css         grafica, anche per la stampa A4
js/util.js            funzioni comuni, moduli e gestione delle immagini
js/db.js              archivio locale (IndexedDB)
js/dati.js            fasi, liste di controllo e tabelle di valori
js/documenti.js       modelli di verbali, avvisi e report
js/app.js             schermate e logica
sw.js                 funzionamento offline
```

Per cambiare le liste di controllo proposte ai nuovi cantieri, modifica `js/dati.js`.
