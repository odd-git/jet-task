/**
 * Interfaccia del calcolatore RAL -> netto.
 *
 * Nessun numero fiscale qui dentro: ogni importo arriva da calcolaNetto().
 * L'array `voci` restituito è già nell'ordine di visualizzazione: viene
 * renderizzato così com'è, senza ricalcolare, riordinare o filtrare.
 */

import { calcolaNetto } from './calcolo.js';
import parametri from './dati/parametri-2026.js';
import { fontePerVoce } from './fonti-voci.js';
import { mostraBarometro } from './barometro.js';

// ---------------------------------------------------------------------------
// Riferimenti DOM
// ---------------------------------------------------------------------------

const inputRal = document.getElementById('input-ral');
const campoRal = inputRal.closest('.campo');
const erroreRal = document.getElementById('errore-ral');
const ecoRal = document.getElementById('eco-ral');
const selectComune = document.getElementById('input-comune');
const segmentedMensilita = document.getElementById('segmented-mensilita');
const btnCalcola = document.getElementById('btn-calcola');

const cardSintesi = document.getElementById('card-sintesi');
const kpiNettoAnnuo = document.getElementById('kpi-netto-annuo');
const kpiNettoMensile = document.getElementById('kpi-netto-mensile');
const kpiMensilitaNota = document.getElementById('kpi-mensilita-nota');
const kpiPrelievo = document.getElementById('kpi-prelievo');
const kpiAliquota = document.getElementById('kpi-aliquota');
const chipIntegrazioni = document.getElementById('chip-integrazioni');

const toggleDettaglio = document.getElementById('toggle-dettaglio');
const toggleTesto = document.getElementById('toggle-testo');
const badgeConteggio = document.getElementById('badge-conteggio');
const chevron = document.getElementById('chevron');

const cardDettaglio = document.getElementById('card-dettaglio');
const corpoDettaglio = document.getElementById('corpo-dettaglio');

const composizione = document.getElementById('composizione');
const barraComposizione = document.getElementById('barra-composizione');
const legendaComposizione = document.getElementById('legenda-composizione');

const elementiBarometro = {
  contenitore: document.getElementById('barometro'),
  disegno: document.getElementById('bicchiere-disegno'),
  quota: document.getElementById('bicchiere-quota'),
  testo: document.getElementById('bicchiere-frase'),
};

const bloccoAvvertenze = document.getElementById('blocco-avvertenze');
const listaAvvertenze = document.getElementById('lista-avvertenze');

// ---------------------------------------------------------------------------
// Formattazione — sempre via Intl, mai manuale
// ---------------------------------------------------------------------------

// useGrouping 'always': il locale italiano di default non raggruppa i numeri
// di quattro cifre, quindi "1802" finirebbe accanto a "23.426" senza punto e
// si leggerebbe come un errore di formattazione.
const formatterEuro = new Intl.NumberFormat('it-IT', {
  maximumFractionDigits: 0,
  useGrouping: 'always',
});
// Per il campo RAL: i centesimi compaiono solo se ci sono davvero, così
// "30.000" non diventa "30.000,00"; ma quando ci sono si mostrano entrambe le
// cifre, perché "30.000,5" per un importo in euro si legge come un refuso.
const formatterRalIntero = new Intl.NumberFormat('it-IT', {
  maximumFractionDigits: 0,
  useGrouping: 'always',
});
const formatterRalConCentesimi = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: 'always',
});

function formatRal(valore) {
  return Number.isInteger(valore)
    ? formatterRalIntero.format(valore)
    : formatterRalConCentesimi.format(valore);
}
const formatterPercentuale = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatEuro(valore) {
  return '€ ' + formatterEuro.format(Math.round(valore));
}

function formatPercentuale(frazione) {
  return formatterPercentuale.format(frazione * 100) + '%';
}

// ---------------------------------------------------------------------------
// Stato locale dell'interfaccia
// ---------------------------------------------------------------------------

let mensilitaSelezionata = 13;
let primaComparsaRisultato = true;
// Il barometro va fermato prima di essere riavviato, altrimenti a ogni
// calcolo resterebbe un timer orfano ad animare la faccina precedente.
let fermaBarometro = () => {};

// ---------------------------------------------------------------------------
// Popolamento comune (dai parametri, mai da un elenco scritto a mano)
// ---------------------------------------------------------------------------

function popolaComuni() {
  const chiavi = Object.keys(parametri.comuni);
  for (const chiave of chiavi) {
    const dati = parametri.comuni[chiave];
    const opzione = document.createElement('option');
    opzione.value = chiave;
    opzione.textContent = dati.nome;
    if (dati.default) opzione.selected = true;
    selectComune.appendChild(opzione);
  }
}

// ---------------------------------------------------------------------------
// Segmented control mensilità
// ---------------------------------------------------------------------------

segmentedMensilita.addEventListener('click', (evento) => {
  const bottone = evento.target.closest('.segmento');
  if (!bottone) return;
  mensilitaSelezionata = Number(bottone.dataset.mensilita);
  for (const b of segmentedMensilita.querySelectorAll('.segmento')) {
    b.setAttribute('aria-pressed', String(b === bottone));
  }
});

// ---------------------------------------------------------------------------
// Parsing e validazione della RAL
// ---------------------------------------------------------------------------

/**
 * Interpreta la RAL scritta a mano, accettando entrambe le convenzioni.
 *
 * Il problema: "30.000" in Italia sono trentamila, in inglese sono trenta.
 * Non si può risolvere guardando il carattere, perché sia il punto sia la
 * virgola fanno entrambi i mestieri a seconda della provenienza di chi scrive.
 *
 * La regola adottata guarda invece **quante cifre seguono l'ultimo
 * separatore**: una o due cifre sono centesimi, tre o più sono migliaia.
 * Funziona perché gli importi in euro non hanno mai più di due decimali e i
 * gruppi di migliaia ne hanno sempre esattamente tre.
 *
 *   "30.000"      → 30000     (tre cifre dopo il punto: migliaia)
 *   "30.000,50"   → 30000.50  (due cifre dopo la virgola: centesimi)
 *   "30000.50"    → 30000.50  (due cifre dopo il punto: centesimi)
 *   "30,000"      → 30000     (tre cifre dopo la virgola: migliaia)
 *   "1.234.567,89"→ 1234567.89
 *
 * Un segno meno iniziale è preservato, così che un valore negativo venga
 * respinto dalla validazione invece di diventare positivo.
 */
function parseRal(testo) {
  const t = (testo || '').trim();
  if (!t) return NaN;

  const negativo = t.charAt(0) === '-';
  const corpo = (negativo ? t.slice(1) : t).replace(/\s|€/g, '');

  // Ammessi solo cifre e separatori: qualunque altro carattere è un errore,
  // non qualcosa da ripulire in silenzio.
  if (!/^[\d.,]+$/.test(corpo)) return NaN;

  const ultimoSeparatore = Math.max(corpo.lastIndexOf(','), corpo.lastIndexOf('.'));

  let parteIntera = corpo;
  let parteDecimale = '';
  if (ultimoSeparatore !== -1) {
    const coda = corpo.slice(ultimoSeparatore + 1);
    if (/^\d{1,2}$/.test(coda)) {
      parteIntera = corpo.slice(0, ultimoSeparatore);
      parteDecimale = coda;
    }
  }

  const cifreIntere = parteIntera.replace(/[^\d]/g, '');
  if (!cifreIntere && !parteDecimale) return NaN;

  const numero = Number(`${cifreIntere || '0'}.${parteDecimale || '0'}`);
  if (!Number.isFinite(numero)) return NaN;
  return negativo ? -numero : numero;
}

function mostraErrore(messaggio) {
  erroreRal.textContent = messaggio;
  erroreRal.hidden = false;
  campoRal.classList.add('ha-errore');
  inputRal.setAttribute('aria-invalid', 'true');
  nascondiRisultato();
}

function pulisciErrore() {
  erroreRal.textContent = '';
  erroreRal.hidden = true;
  campoRal.classList.remove('ha-errore');
  inputRal.removeAttribute('aria-invalid');
}

function nascondiRisultato() {
  fermaBarometro();
  elementiBarometro.contenitore.hidden = true;
  cardSintesi.hidden = true;
  cardDettaglio.hidden = true;
  bloccoAvvertenze.hidden = true;
}

/**
 * Eco dell'interpretazione.
 *
 * Invece di spiegare a parole che la virgola separa i decimali — istruzione
 * che nessuno legge — mostriamo subito come è stato letto ciò che è stato
 * scritto. Chi digita "30000.50" vede comparire "€ 30.000,50" e impara la
 * convenzione dal risultato, senza doverla studiare.
 *
 * Compare solo quando il testo contiene un separatore: su "30000" sarebbe
 * rumore, perché non c'è nulla di ambiguo da chiarire.
 */
function aggiornaEcoRal() {
  const testo = inputRal.value;
  const contieneSeparatore = /[.,]/.test(testo);
  const valore = parseRal(testo);

  if (!contieneSeparatore || !Number.isFinite(valore) || valore <= 0) {
    ecoRal.hidden = true;
    ecoRal.textContent = '';
    return;
  }

  ecoRal.textContent = 'Interpretato come € ' + formatRal(valore);
  ecoRal.hidden = false;
}

inputRal.addEventListener('input', aggiornaEcoRal);

// A blur il campo si riscrive nella forma canonica italiana: l'eco ha già
// mostrato l'interpretazione, qui il campo ci si allinea.
inputRal.addEventListener('blur', () => {
  const valore = parseRal(inputRal.value);
  if (Number.isFinite(valore) && valore > 0) {
    inputRal.value = formatRal(valore);
    aggiornaEcoRal();
  }
});

// ---------------------------------------------------------------------------
// Rendering del dettaglio — la cascata, riga per riga, ordine invariato
// ---------------------------------------------------------------------------

function segnoEFormato(voce) {
  const assoluto = formatEuro(Math.abs(voce.importo));
  if (voce.importo === 0) return assoluto;
  if (voce.tipo === 'trattenuta' || voce.tipo === 'detrazione') return '− ' + assoluto;
  if (voce.tipo === 'integrazione') return '+ ' + assoluto;
  return assoluto;
}

/** Chiude ogni popover aperto. Ne resta al massimo uno alla volta. */
function chiudiPopoverFonti(escluso) {
  for (const aperto of corpoDettaglio.querySelectorAll('.btn-fonte[aria-expanded="true"]')) {
    if (aperto === escluso) continue;
    aperto.setAttribute('aria-expanded', 'false');
    document.getElementById(aperto.getAttribute('aria-controls')).hidden = true;
  }
}

/**
 * Costruisce il pulsante ⓘ e il popover con la norma di riferimento.
 *
 * La fonte sta accanto al numero, non in un documento a parte: chi legge una
 * trattenuta può vedere subito da quale norma discende.
 */
function costruisciFonte(voce, indice, contesto) {
  const fonte = fontePerVoce(voce.chiave, parametri, contesto);
  if (!fonte) return null;

  const idPopover = `fonte-${indice}`;

  const bottone = document.createElement('button');
  bottone.type = 'button';
  bottone.className = 'btn-fonte';
  bottone.textContent = 'i';
  bottone.setAttribute('aria-expanded', 'false');
  bottone.setAttribute('aria-controls', idPopover);
  bottone.setAttribute('aria-label', `Fonte normativa: ${voce.etichetta}`);

  const popover = document.createElement('div');
  popover.className = 'popover-fonte';
  popover.id = idPopover;
  popover.hidden = true;

  const titolo = document.createElement('p');
  titolo.className = 'popover-titolo';
  titolo.textContent = fonte.titolo;
  popover.appendChild(titolo);

  for (const paragrafo of fonte.corpo) {
    const p = document.createElement('p');
    p.textContent = paragrafo;
    popover.appendChild(p);
  }

  bottone.addEventListener('click', () => {
    const eraAperto = bottone.getAttribute('aria-expanded') === 'true';
    chiudiPopoverFonti(bottone);
    bottone.setAttribute('aria-expanded', String(!eraAperto));
    popover.hidden = eraAperto;
  });

  return { bottone, popover };
}

function renderDettaglio(voci, contesto) {
  corpoDettaglio.innerHTML = '';
  voci.forEach((v, indice) => {
    const tr = document.createElement('tr');
    tr.className = `riga-${v.tipo}`;

    const tdEtichetta = document.createElement('td');
    const cella = document.createElement('div');
    cella.className = 'cella-voce';

    const etichetta = document.createElement('span');
    etichetta.textContent = v.etichetta;
    cella.appendChild(etichetta);

    const fonte = costruisciFonte(v, indice, contesto);
    if (fonte) cella.append(fonte.bottone, fonte.popover);

    tdEtichetta.appendChild(cella);

    const tdImporto = document.createElement('td');
    tdImporto.textContent = segnoEFormato(v);
    if (v.importo === 0) tdImporto.classList.add('valore-zero');

    tr.append(tdEtichetta, tdImporto);
    corpoDettaglio.appendChild(tr);
  });

  badgeConteggio.textContent = `${voci.length} voci`;
}

// Chiusura dei popover: Escape e click fuori. Il click sul pulsante è gestito
// dal suo handler, quindi qui va ignorato per non riaprire e richiudere subito.
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape') chiudiPopoverFonti(null);
});

document.addEventListener('click', (evento) => {
  if (evento.target.closest('.btn-fonte, .popover-fonte')) return;
  chiudiPopoverFonti(null);
});

// ---------------------------------------------------------------------------
// Barra di composizione
// ---------------------------------------------------------------------------

/**
 * Mostra in proporzione dove finisce la RAL.
 *
 * I contributi hanno un colore neutro e non rosso: tecnicamente non sono
 * un'imposta ma previdenza, e distinguerli visivamente dalle imposte vere
 * (IRPEF e addizionali) è più corretto che ammucchiare tutto sotto "tasse".
 *
 * Le larghezze sono normalizzate sulla somma dei segmenti, non sulla RAL:
 * quando ci sono integrazioni il netto le comprende, quindi la somma supera
 * la RAL. La legenda riporta gli importi in euro, così la barra resta un
 * confronto di proporzioni e non promette una percentuale che non è.
 */
function renderComposizione(risultato) {
  const { totali } = risultato;
  const irpefNetta = risultato.voci.find((v) => v.chiave === 'irpef_netta').importo;

  const segmenti = [
    { chiave: 'contributi', etichetta: 'Contributi INPS', valore: totali.contributi },
    { chiave: 'irpef', etichetta: 'IRPEF netta', valore: irpefNetta },
    { chiave: 'addizionali', etichetta: 'Addizionali', valore: totali.addizionali },
    { chiave: 'netto', etichetta: 'Netto in tasca', valore: totali.nettoAnnuo },
  ];

  const somma = segmenti.reduce((tot, s) => tot + s.valore, 0);

  barraComposizione.innerHTML = '';
  legendaComposizione.innerHTML = '';

  for (const segmento of segmenti) {
    if (segmento.valore > 0) {
      const parte = document.createElement('span');
      parte.className = `parte parte-${segmento.chiave}`;
      parte.style.width = `${(segmento.valore / somma) * 100}%`;
      barraComposizione.appendChild(parte);
    }

    // La voce resta in legenda anche a zero: sapere che una trattenuta esiste
    // e non è dovuta è informazione, esattamente come nella tabella.
    const voce = document.createElement('li');
    const punto = document.createElement('span');
    punto.className = `punto punto-${segmento.chiave}`;
    const testo = document.createElement('span');
    testo.textContent = segmento.etichetta;
    const importo = document.createElement('span');
    importo.className = 'importo';
    importo.textContent = formatEuro(segmento.valore);

    voce.append(punto, testo, importo);
    legendaComposizione.appendChild(voce);
  }

  composizione.hidden = false;
}

// ---------------------------------------------------------------------------
// Rendering della sintesi
// ---------------------------------------------------------------------------

function renderSintesi(risultato) {
  const { totali, input } = risultato;

  kpiNettoAnnuo.textContent = formatEuro(totali.nettoAnnuo);
  kpiNettoMensile.textContent = formatEuro(totali.nettoMensile);
  kpiMensilitaNota.textContent = `su ${input.mensilita} mensilità · media`;
  kpiPrelievo.textContent = formatEuro(totali.prelievoTotale);
  kpiAliquota.textContent = `aliquota effettiva ${formatPercentuale(totali.aliquotaEffettiva)}`;

  if (totali.integrazioni > 0) {
    chipIntegrazioni.textContent = `+ ${formatEuro(totali.integrazioni)} di integrazioni`;
    chipIntegrazioni.hidden = false;
  } else {
    chipIntegrazioni.hidden = true;
  }

  renderComposizione(risultato);

  fermaBarometro();
  fermaBarometro = mostraBarometro(elementiBarometro, {
    ral: input.ral,
    nettoAnnuo: totali.nettoAnnuo,
  });
}

function renderAvvertenze(avvertenze) {
  listaAvvertenze.innerHTML = '';
  for (const testo of avvertenze) {
    const li = document.createElement('li');
    li.textContent = testo;
    listaAvvertenze.appendChild(li);
  }
  bloccoAvvertenze.hidden = avvertenze.length === 0;
}

// ---------------------------------------------------------------------------
// Toggle dettaglio — affordance di espansione (§3.4)
// ---------------------------------------------------------------------------

function collassaDettaglio() {
  toggleDettaglio.setAttribute('aria-expanded', 'false');
  toggleTesto.textContent = 'Vedi tutte le voci trattenute';
  cardDettaglio.hidden = true;
}

function espandiDettaglio() {
  toggleDettaglio.setAttribute('aria-expanded', 'true');
  toggleTesto.textContent = 'Nascondi il dettaglio';
  cardDettaglio.hidden = false;
}

toggleDettaglio.addEventListener('click', () => {
  const aperto = toggleDettaglio.getAttribute('aria-expanded') === 'true';
  if (aperto) {
    collassaDettaglio();
  } else {
    espandiDettaglio();
  }
});

function triggerRichiamoChevron() {
  chevron.classList.remove('richiamo');
  // forza il reflow per poter far ripartire l'animazione
  void chevron.offsetWidth;
  chevron.classList.add('richiamo');
}

// ---------------------------------------------------------------------------
// Click su Calcola
// ---------------------------------------------------------------------------

btnCalcola.addEventListener('click', eseguiCalcolo);

function eseguiCalcolo() {
  const ral = parseRal(inputRal.value);

  if (!inputRal.value.trim()) {
    mostraErrore('Inserisci una RAL per calcolare il netto.');
    return;
  }
  if (!Number.isFinite(ral) || ral <= 0) {
    mostraErrore('La RAL deve essere un numero maggiore di zero.');
    return;
  }

  pulisciErrore();
  inputRal.value = formatRal(ral);
  aggiornaEcoRal();

  btnCalcola.disabled = true;
  try {
    const chiaveComune = selectComune.value;
    const risultato = calcolaNetto(
      { ral, comune: chiaveComune, mensilita: mensilitaSelezionata },
      parametri
    );

    renderSintesi(risultato);
    renderDettaglio(risultato.voci, {
      comune: chiaveComune,
      regione: parametri.comuni[chiaveComune].regione,
    });
    renderAvvertenze(risultato.avvertenze);

    cardSintesi.hidden = false;
    collassaDettaglio();
    bloccoAvvertenze.hidden = risultato.avvertenze.length === 0;

    if (primaComparsaRisultato) {
      primaComparsaRisultato = false;
      triggerRichiamoChevron();
    }
  } catch (err) {
    mostraErrore(err.message);
  } finally {
    btnCalcola.disabled = false;
  }
}

// Invio da tastiera nel campo RAL
inputRal.addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter') {
    evento.preventDefault();
    eseguiCalcolo();
  }
});

// ---------------------------------------------------------------------------
// Avvio
// ---------------------------------------------------------------------------

popolaComuni();
