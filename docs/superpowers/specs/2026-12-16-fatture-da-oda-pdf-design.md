# Fatture da OdA in PDF

## Scopo
Caricare uno o più ordini di acquisto (OdA) ITT in PDF e creare le fatture su Odoo senza ricopiare i dati a mano, con o senza dichiarazione d'intento.

## Approcci
- **A. Lettura nella dashboard (scelto da Loris).** Riusa le funzioni Odoo esistenti e mostra un'anteprima. Richiede una libreria PDF e va aggiornata se ITT cambia modello.
- **B. Lettura dentro Odoo.** Riutilizzabile altrove, ma obbliga a modificare il modulo in produzione.
- **Estendere le schede Excel.** Scartato: raggruppano per mese e prefisso, non per OdA.

## Deciso con Loris
- Dati usati: numero documento, descrizione, quantità, prezzo unitario. La consegna si ignora.
- Stessa aliquota IVA per tutti: quella già impostata per le fatture ODA.
- Caricamento e lettura di più PDF insieme.
- Tre modi di raggruppare: una fattura per PDF, tutti in un'unica fattura, oppure selezione manuale di quali accorpare.

## Flusso
Nuova scheda "Fatture da OdA (PDF)" nel gruppo Emissione.
1. Si caricano i PDF. Ognuno mostra righe, totale ed esito; un file illeggibile non blocca gli altri.
2. Si sceglie il raggruppamento. Predefinito: una per OdA. In "Scelgo io" si spuntano gli OdA e si preme "Accorpa"; "Separa" annulla. Gli OdA non accorpati restano fatture singole.
3. Su ogni fattura risultante si attiva o no la dichiarazione. Predefinito: no.
4. Si controlla l'anteprima (descrizioni modificabili) e si crea.

## Regole di lettura
- Numero: "Numero Documento" nel PDF. Se il nome del file ne riporta uno diverso, OdA bloccato.
- Prezzo unitario = prezzo lordo / base (es. 1.000.000,00 / 1000 NR = 1.000,00). La base si legge dal documento, non è fissa.
- Descrizione: testo della posizione fino a "Richiesta d'acquisto", incluso quello dopo il prezzo o nella pagina seguente, esclusi intestazioni e piè di pagina.
- Controlli: quantità x prezzo = netto di ogni posizione; somma = valore netto del documento. Se non tornano, o manca un dato, OdA bloccato con il motivo.
- Prezzo con più di 2 decimali: avviso, perché Odoo potrebbe arrotondarlo.
- Stesso numero OdA caricato due volte: il secondo è segnalato ed escluso.

## Regole di fatturazione
- La dichiarazione vale per l'intera fattura, quindi per tutti gli OdA accorpati.
- Righe ordinate per numero OdA e posizione; ogni riga porta il proprio numero OdA, come nelle fatture ODA di oggi.
- Senza dichiarazione: funzione e impostazioni di "Fatture ODA". Con dichiarazione: funzione e impostazioni di "Fatture con dichiarazione", bollo compreso.
- Numerazione: ultimo numero riletto da Odoo prima di ogni creazione, poi progressivo.
- Le fatture create non si possono ricreare dalla stessa schermata; quelle in errore si possono ritentare. Se cade la connessione durante la creazione, si invita a controllare l'elenco prima di riprovare.

## Fuori ambito
- Modifiche al modulo Odoo, allegare il PDF alla fattura, PDF scansionati.
- Riconoscere OdA già fatturati in sessioni precedenti.

## Da verificare
Il codice Odoo non è disponibile qui. Va controllato con una fattura di prova per ciascuna modalità: stato in cui nasce, numero OdA sulle righe, uso dei campi mese e prefisso (pensati per gli Excel), bollo.

## Scelte lasciate a chi sviluppa
- Lettura PDF in un modulo separato e testabile; scheda in un componente proprio, per non allungare FatturazioneView.
- Libreria PDF servita dalla dashboard stessa, compatibile con le regole di sicurezza della pubblicazione (CSP).
- Test sui quattro modelli reali con dati personali rimossi. La cartella OdA va esclusa da git: contiene nomi ed e-mail.
