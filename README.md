# Calcolatore RAL → netto

Proiezione della retribuzione netta annuale e mensile a partire dalla RAL, con il dettaglio di ogni voce trattenuta al lordo. Anno d'imposta **2026**.

**Pagina live:** https://odd-git.github.io/jet-task/

---

## Come si apre

La pagina va **servita via http**, non aperta da disco: usa moduli ES, che i browser caricano applicando le regole CORS, e un'origine `file://` è opaca. In locale:

```bash
python3 -m http.server
# poi http://localhost:8000
```

Per rieseguire i controlli di calcolo serve Node:

```bash
node verifica.mjs milano
node verifica.mjs vicenza
```

## Struttura

| File | Ruolo |
|---|---|
| `index.html` · `stile.css` · `app.js` | Interfaccia. Nessun numero fiscale: ogni importo arriva dal motore |
| `calcolo.js` | Motore di calcolo. Funzione pura, nessun accesso al DOM, **nessuna costante fiscale** |
| `dati/parametri-2026.js` | Aliquote, soglie e formule dell'anno d'imposta, ognuna con la propria fonte inline |
| `fonti-voci.js` | Collega ogni voce della cascata alla norma da mostrare nel popover |
| `barometro.js` | Il bicchiere: quota di RAL che resta in tasca, disegnata |
| `verifica.mjs` | Tabella di controllo su 26 RAL campione |
| `favicon.svg` | Icona: lo stesso bicchiere come indicatore di livello |
| `assunzioni.md` | Semplificazioni, con motivo e impatto. **Da leggere insieme al risultato** |

Zero dipendenze, zero build step, nessuna risorsa esterna.

**I parametri sono dati versionati per anno, separati dalla logica.** Questo dominio cambia ogni gennaio — nel solo 2026 sono cambiate l'aliquota del secondo scaglione IRPEF e la prima fascia pensionabile INPS. Aggiungere un anno significa aggiungere un file, non toccare il codice.

## Il modello di calcolo

```
RAL
 ├─ − contributi INPS          9,19% + 1% oltre la prima fascia (56.224 €)
 = IMPONIBILE FISCALE          ( = reddito complessivo, nel caso standard )
 ├─ IRPEF lorda                per scaglioni: 23% · 33% · 43%
 ├─ − detrazione art. 13       per fascia, + 65 € fra 25.000 e 35.000
 ├─ − ulteriore detrazione     1.000 € fra 20.000 e 32.000, decrescente fino a 40.000
 │     ⤷ entrambe limitate dall'imposta lorda: l'IRPEF netta non va sotto zero
 ├─ − addizionale regionale    Lombardia per scaglioni · Veneto ad aliquota unica
 ├─ − addizionale comunale     soglia secca di esenzione
 ├─ + trattamento integrativo  1.200 € fino a 15.000, se l'imposta lorda supera la detrazione
 ├─ + somma integrativa        7,1% / 5,3% / 4,8% fino a 20.000
 = NETTO ANNUO                 ÷ mensilità = netto mensile (media)
```

Il punto che regge tutto: **trattamento integrativo e somma integrativa non riducono l'imposta, si sommano al netto**; le detrazioni invece abbattono l'imposta lorda. Sbagliare dove si aggancia ciascuna sposta il risultato di centinaia di euro, ed è l'errore più comune fra i calcolatori online.

## Come è stato verificato

**Controlli interni** (`verifica.mjs`, 26 RAL scelte per attraversare ogni discontinuità nota): identità di bilancio, IRPEF netta mai negativa, salto della soglia comunale entro l'atteso, trattamento integrativo assente sotto la capienza, ulteriore detrazione azzerata esattamente a 40.000 € di reddito.

**Confronto esterno**, voce per voce con calcolatori pubblici indipendenti:

| RAL (Milano, 13 mensilità) | Esito |
|---|---|
| 20.000 | Corrispondenza esatta su tutte le voci |
| 50.000 | Corrispondenza esatta su tutte le voci, netto annuo 32.568 € |
| 30.000 | Scostamento di **65 €**, a favore di questo modello |

Lo scostamento a 30.000 € è l'**incremento previsto dall'art. 13, comma 1, ultimo periodo, del TUIR**, dovuto per reddito complessivo fra 25.000 e 35.000 € e omesso dal riferimento esterno. Verificato vigente nel 2026 sul testo coordinato dell'articolo.

Nota sulla qualità dei riferimenti pubblici: diversi aggregatori consultati contengono errori verificabili — alcuni pubblicano ancora il **35%** per il secondo scaglione 2026, superato dalla L. 199/2025. Sono utili come controprova riga per riga, non come verità di riferimento: l'ancoraggio resta la fonte normativa.

## Fonti

| Voce | Fonte |
|---|---|
| Scaglioni IRPEF 2026 (23 / 33 / 43%) | Agenzia delle Entrate, scheda "Aliquote e calcolo dell'IRPEF"; riduzione 35%→33% da L. 199/2025 |
| Detrazione lavoro dipendente e incremento 65 € | Art. 13 TUIR, testo coordinato |
| Somma integrativa e ulteriore detrazione | L. 207/2024 art. 1 commi 4-9; circolare Agenzia delle Entrate n. 4 del 16/05/2025. Misura **strutturale**: il testo vigente non contiene limitazioni temporali |
| Trattamento integrativo | D.l. 3/2020 art. 1, come modificato dalla L. 207/2024 |
| Contributi INPS | Aliquota IVS FPLD; prima fascia pensionabile e massimale 2026 |
| Addizionale regionale Lombardia | Dipartimento Finanze; art. 72 c. 1 l.r. 10/2003 |
| Addizionale regionale Veneto | Dipartimento Finanze; d.lgs. 68/2011 art. 6 e l.r. 19/2005 |
| Addizionale comunale Milano e Vicenza | Delibere comunali pubblicate dal MEF |

Ogni parametro porta la propria fonte **dentro il file dati**, e la pagina la mostra: il pulsante ⓘ accanto a ciascuna voce del dettaglio apre la norma da cui quel numero discende.

## Limiti

Il risultato è una **proiezione annuale**, non una busta paga. Le assunzioni, il loro impatto e i parametri non confermati su fonte primaria sono elencati in [`assunzioni.md`](assunzioni.md) — vale la pena leggerli prima di usare i numeri.

In breve: caso standard senza familiari a carico né oneri deducibili; netto mensile come media, quindi la tredicesima nella realtà vale meno; addizionali calcolate per competenza sull'anno corrente; due soli comuni; fascia di RAL 9.000–16.500 € non riscontrata su fonte esterna.

## Metodo di lavoro

Ricerca delle fonti, modello di calcolo e implementazione sono stati svolti con l'assistenza di **Claude Code** (Anthropic); i commit ne riportano l'attribuzione con `Co-Authored-By`.

Lo strumento non sostituisce la verifica: ogni parametro fiscale porta la propria fonte in [`dati/parametri-2026.js`](dati/parametri-2026.js), i punti rimasti senza conferma primaria sono dichiarati in [`assunzioni.md`](assunzioni.md), e la catena di calcolo è riproducibile con `node verifica.mjs`. Sono i tre posti da cui partire per contestare un numero.
