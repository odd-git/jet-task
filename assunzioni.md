# Assunzioni e semplificazioni

Anno d'imposta **2026**. Caso coperto: impiegato a tempo indeterminato, anno intero, nessun familiare a carico, nessuna agevolazione.

---

## Il criterio

Il dominio è troppo vasto per essere coperto tutto, quindi la domanda non è *quanto* semplificare ma *cosa*. La regola che ho seguito:

> **Una semplificazione è accettabile se rimuove un _caso_. È pericolosa se rimuove un _meccanismo_.**

Fissare "nessun familiare a carico" toglie un caso: la catena di calcolo resta intera e il giorno in cui serve si aggiunge un ramo. Calcolare l'IRPEF sulla RAL invece che sull'imponibile fiscale toglie un meccanismo: la catena non è ridotta, è sbagliata.

Di conseguenza il calcolatore ha **pochi input ma la catena completa**: contributi, imponibile fiscale, IRPEF progressiva, detrazione da lavoro dipendente, cuneo fiscale, addizionali regionale e comunale, trattamento integrativo. Nessuno di questi passaggi è saltato o approssimato.

## Casi esclusi

| Assunzione | Perché | Impatto |
|---|---|---|
| Nessun familiare a carico | Detrazioni art. 12 TUIR: circostanza personale, esplicitamente fuori dal caso "standard" della consegna | Sottostima il netto di chi ha carichi di famiglia |
| Nessun onere deducibile o detraibile | Mutuo, spese sanitarie, previdenza complementare: stessa natura | Sottostima il netto |
| Anno lavorato intero | Nessun rateo, nessun rapporto infrannuale | Nessuno nel caso coperto |
| Nessun fringe benefit, welfare, buoni pasto, premio di risultato | Non fanno parte della RAL: includerli cambierebbe la domanda da "RAL → netto" a "pacchetto retributivo → netto" | Nessuno: sono voci aggiuntive, non sottratte |
| Nessun conguaglio, arretrato o reddito a tassazione separata | Fuori dal calcolo di proiezione annuale | Nessuno |
| TFR escluso dalla RAL e dal netto | È accantonato, non erogato in busta paga | Nessuno |
| Aliquota INPS **9,19%** | Azienda fuori dal campo di applicazione CIGS. Nelle aziende CIGS oltre i 15 dipendenti si aggiunge lo 0,30% a carico del lavoratore → 9,49% | ~150 €/anno di netto in più su RAL 50.000 rispetto al caso CIGS |
| Lavoratore iscritto dopo il 1996 | Rileva solo per il massimale contributivo | Nessuno sotto 122.295 € di RAL |

## Scelte che cambiano il significato del numero

Non sono esclusioni: sono modi di calcolare che vanno dichiarati perché il risultato si legge diversamente.

**Addizionali per competenza sull'anno corrente.** Nella realtà si versano come saldo dell'anno precedente in 11 rate più acconto. Qui sono calcolate sull'anno in corso: il netto è quindi "a regime", non la cassa effettiva dell'anno.

**Il netto mensile è una media**, non una busta paga. Le detrazioni si spalmano su 12 mensilità, quindi la tredicesima è tassata quasi piena e vale meno della media mostrata. La pagina lo dichiara accanto al risultato.

**Le mensilità sono un input** (12/13/14) perché dipendono dal CCNL e non sono deducibili dalla RAL.

**Solo due comuni**, Milano e Vicenza. Non è un database nazionale: sono due configurazioni *strutturalmente diverse* — Lombardia progressiva per scaglioni contro Veneto ad aliquota unica, soglie di esenzione comunale a 23.000 e 15.000 € — scelte perché obbligano il modello a gestire entrambe le forme invece di adattarsi per caso a una sola. Lo schema dati supporta anche l'addizionale comunale a scaglioni; il dataset non la popola perché non disponevo di scaglioni verificati.

## Cosa NON è stato semplificato

Elencato perché è la parte che distingue questo calcolatore da molti disponibili online:

- distinzione fra imponibile previdenziale e imponibile fiscale;
- IRPEF progressiva **per scaglioni**, con la nuova aliquota **33%** per la fascia 28.000–50.000 introdotta dalla Legge di Bilancio 2026;
- incremento di **65 €** della detrazione art. 13 per reddito fra 25.000 e 35.000 €;
- **incapienza**: le detrazioni non generano credito, si fermano all'imposta lorda;
- cuneo fiscale completo: somma integrativa (L. 207/2024 c. 4) e ulteriore detrazione (c. 6), applicate al punto giusto della catena — la prima **si somma al netto** senza toccare l'imposta, la seconda **abbatte l'imposta lorda**;
- condizione di **capienza** del trattamento integrativo, che nel caso standard lo fa operare solo sopra ~8.500 € di reddito;
- **soglia secca** dell'addizionale comunale: superata la soglia si paga sull'intero imponibile, non sull'eccedenza.

## Limiti dichiarati

**Validazione esterna parziale.** Il modello è stato riscontrato voce per voce con calcolatori pubblici su RAL 20.000, 30.000 e 50.000. La fascia **9.000–16.500 €** — dove agiscono trattamento integrativo e somma integrativa, e dove cadono le due discontinuità più marcate — **non è stata riscontrata su fonte esterna**: nessun riferimento pubblico consultato ne espone il dettaglio. Quella parte è validata contro la norma e contro i controlli interni, non contro un terzo.

**Parametri non confermati su fonte primaria** (tutti a impatto limitato, ma vanno detti):

| Parametro | Stato |
|---|---|
| Aliquota IVS 9,19% | Fonti professionali concordi; conferma su fonte INPS primaria non ottenuta |
| Prima fascia pensionabile 56.224 € | Valore concorde, ma il riferimento intercettato riguarda artigiani e commercianti, non i dipendenti. Rileva solo sopra quella soglia |
| Massimale contributivo 122.295 € | Fonte secondaria singola. Sopra 122.295 € di RAL il risultato non è garantito |
| Soglia secca di Vicenza | Natura assunta per analogia con Milano, non verificata sul testo della delibera |

**Fuori perimetro dichiarato**: sterilizzazione IRPEF oltre 200.000 € di reddito, aliquota regionale veneta agevolata per disabili, fascia estesa 15.001–28.000 € del trattamento integrativo (nel caso standard non si verifica mai). Sono state considerate ed escluse, non ignorate: i parametri le riportano esplicitamente.
