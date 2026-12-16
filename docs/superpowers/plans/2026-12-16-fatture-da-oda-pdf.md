# Fatture da OdA in PDF Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nuova scheda in Fatturazione che legge più OdA in PDF, li raggruppa a scelta e crea le fatture su Odoo, con o senza dichiarazione d'intento.

**Architecture:** Moduli puri in `src/oda/` (lettura, raggruppamento, creazione) testati con Node; un componente Vue li usa e chiama le funzioni già presenti in `odoo-service.js`. `FatturazioneView.vue` cambia solo per registrare la scheda.

**Tech Stack:** Vue 3, Vite 5, `pdfjs-dist` 6.x (build `legacy`), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-16-fatture-da-oda-pdf-design.md`

## Global Constraints

- Lavorare sul branch `fatture-oda-pdf`; nessun push senza richiesta.
- Nessuna modifica al modulo Odoo né alle schede Excel esistenti.
- Nessuna fattura reale durante lo sviluppo: le chiamate di creazione si provano solo con funzioni finte. La prova su Odoo la fa Loris.
- Prezzo unitario = prezzo lordo / base letta dal documento; mai il valore grezzo.
- IVA: `odaCfg.tax_id` per tutti. Dichiarazione predefinita: no.
- PDF e nomi/e-mail/telefoni ITT mai nel repo. Testi dell'interfaccia in italiano.
- I moduli in `src/oda/` usano import relativi (Node non risolve `@`).

## Review Focus

1. Lettura dell'ultimo numero fattura fallita: non si crea nulla (oggi le altre schede ripartirebbero da 0001). Task 3.
2. Una fattura fallisce a metà lotto: il suo numero passa alla successiva, senza buchi. Task 3.
3. Descrizione che continua dopo il prezzo nella pagina seguente: testo unito alla posizione giusta. Task 1.
4. PDF che non è un OdA, o file corrotto: errore su quel file, gli altri proseguono. Task 1 e 4.
5. Cambio scheda dopo aver caricato i PDF: file, scelte ed esiti restano. Task 4.

---

### Task 1: Lettura dell'OdA

**Files:**
- Create: `src/oda/parseOda.js`, `tests/parseOda.test.mjs`, `tests/fixtures/oda/{4700000001,4700000002,4700000003,4700000004}.json`
- Modify: `package.json` (script `"test": "node --test tests/*.test.mjs"`), `.gitignore` (riga `/OdA/`)

**Interfaces:**
- Produces: `parseItalianNumber(s: string): number` (NaN se non valido)
- Produces: `parseOda(pages: Array<Array<{x:number,y:number,str:string}>>, fileName: string): Oda`
- `Oda = { fileName, number: string|null, lines: Array<{position:number, description:string, quantity:number, unitPrice:number, net:number}>, total: number|null, errors: string[], warnings: string[] }`. `errors` non vuoto = OdA bloccato. Non lancia mai eccezioni per contenuto inatteso.

- [ ] **Step 1: Generare le fixture.** Con uno script nello scratchpad, estrarre da ogni PDF in `OdA/` gli elementi `{x: transform[4], y: transform[5], str}` non vuoti, come array di pagine. Tenere solo gli elementi con `y < 480` e la riga "Numero Documento" (y ≈ 679). Sostituire richiedente con `Mario Rossi.`, e-mail con `mario.rossi@example.com`, centralino con `+39 000000000`. Verifica: `grep -riE "<cognomi presenti nei PDF>|itt\.com/|@itt" tests/fixtures` trova al più gli URL `fileshare.itt.com`.

- [ ] **Step 2: Scrivere i test** (`load(n)` legge la fixture; il nome file è `OdA n° <n> da ITT ITALIA srl.pdf`)

```js
// risultati attesi: [descrizione, quantità, prezzo, netto]
const EXPECTED = {
  4700000001: { total: 3000, lines: [
    ['Manutenzione area verde zona 1', 1, 1000, 1000],
    ['Manutenzione area verde zona 2', 1, 1000, 1000],
    ['Manutenzione area verde zona 3', 1, 1000, 1000]] },
  4700000002: { total: 45, lines: [['Panini x visita cliente Alfa DEL 14/09/2026', 1, 45, 45]] },
  4700000003: { total: 80, lines: [['pranzo x visita cliente Beta DEL 02/10/2026.', 1, 80, 80]] },
  4700000004: { total: 70, lines: [
    ['PRANZO PER VISITA GAMMA DEL 29.10.2026', 1, 36, 36],
    ['PRANZO PER VISITA GAMMA DEL 30.10.2026', 1, 34, 34]] },
}
// per ciascuno: number === n, errors e warnings vuoti, lines e total come sopra
```

Altri test, modificando una copia delle fixture:
- `parseItalianNumber`: `'1.000.000,00'` → 1000000; `'1000'` → 1000; `'1.250,50'` → 1250.5; `'abc'` → NaN.
- nome file con `4700999999`: `errors` contiene un testo con entrambi i numeri; nome file `scansione.pdf`: nessun errore.
- "Valore netto" portato a `3.100,00 EUR`: un errore.
- netto di una posizione diverso da quantità × prezzo: un errore che cita la posizione.
- quantità `2,50`, lordo `10.000,00 EUR`, base `100 NR`, netto e totale `250,00`: prezzo 100, nessun errore (la base non è fissa).
- lordo `1.234,00 EUR` su base 1000 con netto e totale `1,23`: prezzo 1.234, nessun errore, un avviso sui decimali.
- riga `DEL 14/09/2026` spostata in una seconda pagina sotto l'intestazione "Position": stessa descrizione attesa.
- posizione senza descrizione: errore; valuta `USD`: errore.
- `parseOda([[{x:10,y:700,str:'Altro documento'}]], 'x.pdf')` e `parseOda([], 'x.pdf')`: `lines` vuoto, errore `Il file non sembra un OdA ITT`.

- [ ] **Step 3: Eseguire** `npm test`. Atteso: FAIL, modulo mancante.

- [ ] **Step 4: Implementare `parseOda`.** Regole di posizione, ricavate dai PDF reali:
  - Righe: elementi con y entro 2 punti, ordinate dall'alto, poi per x. Testo di una riga: elementi uniti con uno spazio, spazi multipli ridotti.
  - Corpo tabella di ogni pagina: sotto la riga che inizia con `Position`, sopra y 30, fino alla riga che inizia con `IL N. DELL'ORDINE`.
  - Nuova posizione: primo elemento intero con x 25–45 e quantità con x 180–265. Le righe precedenti alla prima posizione (condizioni generali) si ignorano. La posizione resta aperta nel cambio pagina.
  - Riga `Prezzo lordo`: importo a x 190–265, base a x 265–380, netto a x ≥ 380.
  - Descrizione: righe il cui primo elemento ha x 55–70, fino a `Richiesta d'acquisto` (poi nulla fino alla posizione seguente).
  - Totale: ultimo importo della riga `Valore netto`. Numero: cifre nella riga `Numero Documento`.
  - Confronti in centesimi arrotondati.

- [ ] **Step 5: Eseguire** `npm test`. Atteso: PASS.
- [ ] **Step 6: Commit** `feat: lettura degli OdA ITT da testo PDF` (`git status` non deve mostrare `OdA/`).

---

### Task 2: Raggruppamento e dati fattura

**Files:**
- Create: `src/oda/invoiceGroups.js`, `tests/invoiceGroups.test.mjs`

**Interfaces:**
- Consumes: `Oda` dal Task 1.
- Produces:
  - `markDuplicates(odas: Oda[], invoicedNumbers: string[]): Oda[]` — copie superficiali (`lines` condivise) con errore aggiunto al secondo OdA con lo stesso numero e a quelli già fatturati nella sessione.
  - `groupOdas(odas: Oda[], mode: 'single'|'all'|'manual', manualGroups: string[][]): Group[]`
  - `Group = { key: string, odaNumbers: string[], lines: Array<Line & {odaNumber:string}>, total: number }`, `key = odaNumbers.join('+')`
  - `buildInvoice(group, { number: number, year: number, odaCfg }): object` — dati per `createInvoicesOda` e `createInvoicesIntent`
  - `buildIntentCfg(intentCfg): object` — gli stessi 12 campi composti in `createIntentInvoices` di `FatturazioneView.vue`

- [ ] **Step 1: Scrivere i test**
  - `single`: un gruppo per OdA valido, per numero crescente anche se caricati in disordine; quelli con `errors` esclusi.
  - `all`: un gruppo, righe per numero OdA e poi posizione, totale 3195 con le quattro fixture.
  - `manual` con `[['4700000003','4700000002']]`: tre gruppi; quello accorpato ha chiave `4700000002+4700000003` e totale 125.
  - `manual` con un numero non più caricato: ignorato. Nessun OdA valido: `[]`.
  - `markDuplicates`: secondo uguale bloccato, primo no; numero già fatturato bloccato; OdA con `number` null mai considerati doppioni.
  - `buildInvoice`:

```js
assert.deepEqual(buildInvoice(group, { number: 42, year: 2026, odaCfg }), {
  nome_fattura: 'FATT/2026/0042/IT',
  mese_label: 'OdA 4700000002, 4700000003',
  oda_prefix: '47',
  partner_id: 8, partner_bank_id: 1, payment_term_id: 9, account_id: null, tax_id: 1,
  narration: 'OdA 4700000002, 4700000003 — generata automaticamente',
  lines: [
    { name: 'Panini x visita cliente Alfa DEL 14/09/2026', admin_ref: '4700000002', quantity: 1, price_unit: 45 },
    { name: 'pranzo x visita cliente Beta DEL 02/10/2026.', admin_ref: '4700000003', quantity: 1, price_unit: 80 },
  ],
})
```

  - `buildIntentCfg`: `account_id` vuoto diventa `null`, `oda_prefixes_str` assente, `declaration_id` riportato.
- [ ] **Step 2: Eseguire** `npm test`. Atteso: FAIL.
- [ ] **Step 3: Implementare** `src/oda/invoiceGroups.js`. Prefissi diversi nello stesso gruppo: unici, uniti con `-`.
- [ ] **Step 4: Eseguire** `npm test`. Atteso: PASS.
- [ ] **Step 5: Commit** `feat: raggruppamento degli OdA in fatture`

---

### Task 3: Creazione in sequenza

**Files:**
- Create: `src/oda/createInvoices.js`, `tests/createInvoices.test.mjs`

**Interfaces:**
- Consumes: `buildInvoice`, `buildIntentCfg` dal Task 2.
- Produces: `createInvoices(jobs, deps): Promise<{ lastNumber: number|null, stopped: boolean }>`
  - `jobs: Array<{ group: Group, withDeclaration: boolean }>`
  - `deps: { year, odaCfg, intentCfg, getLastNumber(): Promise<{last_number}>, createPlain(invoices): Promise<Result[]>, createIntent(invoices, cfg): Promise<Result[]>, onResult(key, outcome) }`
  - `outcome: { status: 'ok'|'error'|'unknown', name: string, moveId?: number, stamp?: boolean, message?: string }` (`stamp` = `bollo_aggiunto`)

- [ ] **Step 1: Scrivere i test** con dipendenze finte
  - Una chiamata per fattura, nell'ordine dei job; ultimo numero 41: nomi `0042`, `0043`. `createIntent` solo per i job con dichiarazione.
  - Secondo di tre con `stato: 'Errore X'`: esito `error`, il terzo usa `0043`, `lastNumber` 43.
  - Secondo di tre lancia un'eccezione: esito `unknown`, il terzo non parte, `stopped: true`, `lastNumber` 42.
  - Risposta vuota o senza `stato`: `unknown` e stop.
  - `getLastNumber` lancia, oppure `last_number` non è un intero ≥ 0: `createInvoices` rigetta e nessuna funzione di creazione viene chiamata.
- [ ] **Step 2: Eseguire** `npm test`. Atteso: FAIL.
- [ ] **Step 3: Implementare.** Il numero avanza solo dopo `stato === 'OK'`.
- [ ] **Step 4: Eseguire** `npm test`. Atteso: PASS.
- [ ] **Step 5: Commit** `feat: creazione in sequenza delle fatture da OdA`

---

### Task 4: Scheda "Fatture da OdA (PDF)"

**Files:**
- Create: `src/oda/readPdf.js`, `src/components/billing/OdaPdfTab.vue`
- Modify: `src/views/FatturazioneView.vue`, `package.json` e `package-lock.json` (`npm install pdfjs-dist@^6.1.0` dopo `npm install`), `README.md` (riga Fatturazione della tabella funzioni)

**Interfaces:**
- Consumes: tutto quanto sopra; `getInvoiceLastNumber`, `createInvoicesOda`, `createInvoicesIntent` da `@/api/odoo-service.js` (`uid, password` per primi, da `auth.getCredentials()`).
- Produces: `readPdfPages(file: File): Promise<Array<Array<{x,y,str}>>>`
- Produces: `<OdaPdfTab :oda-cfg :intent-cfg @toast="(msg, type)" @numbered="(n)" @settings="('oda'|'intent')" />`

- [ ] **Step 1: `readPdf.js`.** Import dinamico di `pdfjs-dist/legacy/build/pdf.mjs`, worker da `pdfjs-dist/legacy/build/pdf.worker.min.mjs?url`, `verbosity: 0`; scarta gli elementi vuoti e chiude il documento alla fine.
- [ ] **Step 2: `OdaPdfTab.vue`**, con lo stile delle schede esistenti (`card`, `btn-secondary`, `input-field`):
  - Selezione multipla `.pdf`; nuovi file si aggiungono, ognuno si può rimuovere. Lettura immediata; un file che non si apre diventa un `Oda` con errore `PDF non leggibile`.
  - Per ogni OdA: numero, nome file, numero righe, totale, esito; errori in rosso e avvisi in arancio, per esteso.
  - Raggruppamento: `Una per PDF` (predefinito), `Tutti in una`, `Scelgo io`. In manuale: caselle sugli OdA liberi, `Accorpa selezionati` (attivo da 2 in su), `Separa` sui gruppi.
  - Per ogni fattura: OdA inclusi, totale imponibile, casella `Dichiarazione d'intento` (stato per `group.key`), righe con descrizione modificabile (scrive nella riga dell'OdA, quindi resta cambiando raggruppamento), quantità, prezzo, netto.
  - Pulsante `Crea N fatture su Odoo`: disattivo se N = 0, se una descrizione è vuota, durante lettura o creazione.
  - Esiti: `ok` mostra nome, id ed eventuale bollo, e gli OdA escono dal raggruppamento come già fatturati; `error` resta disponibile per riprovare; `unknown` mostra `Esito incerto: controlla l'elenco fatture prima di riprovare` ed è escluso finché non si preme `Ho controllato, riprova`. Durante la creazione raggruppamento e campi sono bloccati.
  - Dopo la creazione emette `numbered` se `lastNumber` non è null. Due pulsanti impostazioni: `Senza dichiarazione` e `Con dichiarazione`.
- [ ] **Step 3: Registrare la scheda** in `FatturazioneView.vue`: `{ key: 'oda_pdf', group: 'Emissione', icon: TAB_ICONS.invoice, label: 'Fatture da OdA (PDF)' }` dopo `intent`; componente con `v-show` (non `v-if`, così lo stato resta); `numbered` aggiorna `odaCfg.lastNumber` e `logCfg.lastNumber`.
- [ ] **Step 4: Verificare** `npm test` (PASS) e `npm run build` (nessun errore, file `pdf.worker.min-*.mjs` in `dist/assets`).
- [ ] **Step 5: Verificare nel browser** con i quattro PDF reali e le chiamate a Odoo intercettate da risposte finte (nessuna richiesta al server reale). Servire `dist` con la CSP di `dist/_headers`. Controllare: importi come nel Task 1; tre raggruppamenti con 4, 1 e 3 fatture (accorpando due OdA); un file non PDF insieme agli altri; stesso PDF due volte; descrizione modificata presente nei dati inviati; cambio scheda e ritorno senza perdite; esiti ok, errore e incerto; nessun errore CSP in console.
- [ ] **Step 6: Commit** `feat: scheda Fatture da OdA (PDF)`

---

## Prova finale su Odoo (Loris)

Una fattura singola senza dichiarazione, una con dichiarazione e una accorpata. Controllare stato, numero, numero OdA sulle righe, testo delle note (i campi `mese_label` e `oda_prefix` nascono per gli Excel), IVA e bollo. Fino ad allora la funzione non è pronta per l'uso reale.
