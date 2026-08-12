/**
 * Calcolo della retribuzione netta annuale a partire dalla RAL.
 *
 * Modulo puro: nessun accesso al DOM, nessuna costante fiscale.
 * Tutti i parametri arrivano da dati/parametri-<anno>.json.
 *
 * Caso coperto: impiegato a tempo indeterminato, anno intero, nessun familiare
 * a carico, nessun onere deducibile o detraibile, nessuna agevolazione.
 * Le semplificazioni sono elencate in assunzioni.md.
 */

// ---------------------------------------------------------------------------
// Helper sugli scaglioni
// ---------------------------------------------------------------------------

/** Vero se `importo` ricade nello scaglione (il limite superiore è incluso). */
function dentroScaglione(importo, scaglione) {
  return scaglione.fino_a === null || importo <= scaglione.fino_a;
}

/**
 * Applica una tabella di scaglioni a un imponibile.
 *
 * Due modalità, non intercambiabili:
 *  - per_scaglioni: ogni aliquota colpisce la sola quota interna allo scaglione
 *    (è il meccanismo dell'IRPEF e dell'addizionale regionale lombarda);
 *  - aliquota_su_intero_reddito: l'aliquota dello scaglione in cui cade il
 *    reddito colpisce l'intero reddito.
 */
function applicaScaglioni(imponibile, { modalita, scaglioni }) {
  if (imponibile <= 0) return 0;

  if (modalita === 'aliquota_su_intero_reddito') {
    const scaglione = scaglioni.find((s) => dentroScaglione(imponibile, s));
    return imponibile * scaglione.aliquota;
  }

  let imposta = 0;
  let inferiore = 0;
  for (const scaglione of scaglioni) {
    const superiore = scaglione.fino_a === null ? Infinity : scaglione.fino_a;
    const quota = Math.min(imponibile, superiore) - inferiore;
    if (quota <= 0) break;
    imposta += quota * scaglione.aliquota;
    inferiore = superiore;
  }
  return imposta;
}

// ---------------------------------------------------------------------------
// 1. Contributi previdenziali a carico del dipendente
// ---------------------------------------------------------------------------

/**
 * La base contributiva è la RAL, limitata dal massimale.
 * Sopra la prima fascia di retribuzione pensionabile si aggiunge, sulla sola
 * eccedenza, il contributo aggiuntivo dell'1%.
 */
function calcolaContributi(ral, p) {
  const base = Math.min(ral, p.massimale.importo);
  const ivs = base * p.aliquota_dipendente;
  const eccedenza = Math.max(0, base - p.contributo_aggiuntivo.soglia_prima_fascia);
  const aggiuntivo = eccedenza * p.contributo_aggiuntivo.aliquota;
  return { ivs, aggiuntivo, totale: ivs + aggiuntivo };
}

// ---------------------------------------------------------------------------
// 2. Detrazione per lavoro dipendente (art. 13 TUIR)
// ---------------------------------------------------------------------------

function calcolaDetrazioneLavoroDipendente(reddito, p) {
  const fascia = p.fasce.find((f) => dentroScaglione(reddito, f));

  let detrazione;
  switch (fascia.tipo) {
    case 'importo_fisso':
      detrazione = fascia.importo;
      break;
    case 'base_piu_quota_decrescente':
      detrazione =
        fascia.base + (fascia.quota * (fascia.riferimento - reddito)) / fascia.divisore;
      break;
    case 'base_per_rapporto':
      detrazione = (fascia.base * (fascia.riferimento - reddito)) / fascia.divisore;
      break;
    default:
      throw new Error(`Tipo di fascia non gestito: ${fascia.tipo}`);
  }

  const inc = p.incremento;
  if (reddito > inc.reddito_oltre && reddito <= inc.reddito_fino_a) {
    detrazione += inc.importo;
  }

  return Math.max(0, detrazione);
}

// ---------------------------------------------------------------------------
// 3. Cuneo fiscale (L. 207/2024, art. 1 commi 4-9)
// ---------------------------------------------------------------------------

/**
 * Somma integrativa: NON è una detrazione. Non concorre alla formazione del
 * reddito e non tocca l'imposta: si somma direttamente al netto.
 *
 * Nota sul comma 5: la fascia percentuale andrebbe individuata sul reddito di
 * lavoro dipendente rapportato all'intero anno, e la percentuale applicata poi
 * al reddito effettivamente percepito. Assumendo l'anno intero i due valori
 * coincidono, quindi qui si usa un solo argomento.
 */
function calcolaSommaIntegrativa(redditoComplessivo, redditoLavoroDipendente, p) {
  if (redditoComplessivo > p.limite_reddito_complessivo) return 0;
  const fascia = p.fasce.find((f) => dentroScaglione(redditoLavoroDipendente, f));
  return redditoLavoroDipendente * fascia.percentuale;
}

/** Ulteriore detrazione: abbatte l'imposta lorda, quindi soggetta a capienza. */
function calcolaUlterioreDetrazione(reddito, p) {
  if (reddito <= p.reddito_oltre || reddito > p.reddito_fino_a) return 0;
  if (reddito <= p.decrescita_oltre) return p.importo_pieno;
  return (p.importo_pieno * (p.riferimento - reddito)) / p.divisore;
}

// ---------------------------------------------------------------------------
// 4. Trattamento integrativo (d.l. 3/2020)
// ---------------------------------------------------------------------------

/**
 * Anche questo si somma al netto, non riduce l'imposta.
 *
 * La condizione di capienza confronta l'imposta lorda con la sola detrazione
 * dell'art. 13: sotto i 15.000 euro spetta solo se l'imposta lorda la supera,
 * il che nel caso standard si verifica sopra i ~8.500 euro di reddito.
 *
 * La fascia estesa 15.001-28.000 non è implementata: richiede detrazioni
 * (familiari a carico, mutui ante-2022) escluse dal caso standard, in assenza
 * delle quali non si verifica mai.
 */
function calcolaTrattamentoIntegrativo(reddito, impostaLorda, detrazioneArt13, p) {
  if (reddito > p.limite_reddito_complessivo) return 0;
  if (impostaLorda <= detrazioneArt13) return 0;
  return p.importo;
}

// ---------------------------------------------------------------------------
// Calcolo completo
// ---------------------------------------------------------------------------

/**
 * @param {object} opzioni
 * @param {number} opzioni.ral        Retribuzione annua lorda in euro
 * @param {string} opzioni.comune     Chiave del comune in parametri.comuni
 * @param {number} opzioni.mensilita  12, 13 o 14
 * @param {object} parametri          Contenuto di parametri-<anno>.json
 */
export function calcolaNetto({ ral, comune, mensilita = 13 }, parametri) {
  if (!(ral > 0)) throw new Error('La RAL deve essere un importo positivo.');

  const datiComune = parametri.comuni[comune];
  if (!datiComune) throw new Error(`Comune non presente nei parametri: ${comune}`);
  const datiRegione = parametri.regioni[datiComune.regione];

  // --- Previdenziale -------------------------------------------------------
  const contributi = calcolaContributi(ral, parametri.contributi_previdenziali);

  // L'imponibile fiscale è la RAL al netto dei contributi. Nel caso standard
  // coincide sia con il reddito complessivo sia con il reddito di lavoro
  // dipendente, perché non ci sono altri redditi né oneri deducibili.
  const imponibileFiscale = ral - contributi.totale;
  const redditoComplessivo = imponibileFiscale;

  // --- IRPEF ---------------------------------------------------------------
  const irpefLorda = applicaScaglioni(imponibileFiscale, parametri.irpef);

  const detrazioneArt13 = calcolaDetrazioneLavoroDipendente(
    redditoComplessivo,
    parametri.detrazione_lavoro_dipendente
  );
  const ulterioreDetrazione = calcolaUlterioreDetrazione(
    redditoComplessivo,
    parametri.cuneo_fiscale.ulteriore_detrazione
  );

  const detrazioniTotali = detrazioneArt13 + ulterioreDetrazione;

  // Incapienza: le detrazioni non generano credito, si fermano all'imposta lorda.
  const detrazioniEffettive = Math.min(detrazioniTotali, irpefLorda);
  const irpefNetta = irpefLorda - detrazioniEffettive;

  // --- Addizionali ---------------------------------------------------------
  // Stessa base dell'IRPEF: reddito complessivo al netto degli oneri deducibili.
  const addizionaleRegionale = applicaScaglioni(
    imponibileFiscale,
    datiRegione.addizionale
  );
  const addizionaleComunale = calcolaAddizionaleComunale(
    imponibileFiscale,
    datiComune.addizionale
  );

  // --- Somme che si aggiungono al netto ------------------------------------
  const trattamentoIntegrativo = calcolaTrattamentoIntegrativo(
    redditoComplessivo,
    irpefLorda,
    detrazioneArt13,
    parametri.trattamento_integrativo
  );
  const sommaIntegrativa = calcolaSommaIntegrativa(
    redditoComplessivo,
    imponibileFiscale,
    parametri.cuneo_fiscale.somma_integrativa
  );

  // --- Totali --------------------------------------------------------------
  const prelievoFiscale = irpefNetta + addizionaleRegionale + addizionaleComunale;
  const prelievoTotale = contributi.totale + prelievoFiscale;
  const integrazioni = trattamentoIntegrativo + sommaIntegrativa;

  const nettoAnnuo = ral - prelievoTotale + integrazioni;

  return {
    input: { ral, comune: datiComune.nome, regione: datiRegione.nome, mensilita },

    // La cascata, nell'ordine in cui va mostrata in pagina.
    voci: [
      voce('ral', 'Retribuzione annua lorda', ral, 'base'),
      voce('contributi_ivs', 'Contributi INPS a carico del dipendente', contributi.ivs, 'trattenuta'),
      voce('contributi_agg', 'Contributo aggiuntivo 1% oltre la prima fascia', contributi.aggiuntivo, 'trattenuta'),
      voce('imponibile', 'Imponibile fiscale', imponibileFiscale, 'subtotale'),
      voce('irpef_lorda', 'IRPEF lorda', irpefLorda, 'trattenuta'),
      voce('detrazione_art13', 'Detrazione per lavoro dipendente', detrazioneArt13, 'detrazione'),
      voce('ulteriore_detrazione', 'Ulteriore detrazione (L. 207/2024 c. 6)', ulterioreDetrazione, 'detrazione'),
      voce('irpef_netta', 'IRPEF netta', irpefNetta, 'subtotale'),
      voce('add_regionale', `Addizionale regionale ${datiRegione.nome}`, addizionaleRegionale, 'trattenuta'),
      voce('add_comunale', `Addizionale comunale ${datiComune.nome}`, addizionaleComunale, 'trattenuta'),
      voce('trattamento_integrativo', 'Trattamento integrativo', trattamentoIntegrativo, 'integrazione'),
      voce('somma_integrativa', 'Somma integrativa (L. 207/2024 c. 4)', sommaIntegrativa, 'integrazione'),
      voce('netto_annuo', 'Netto annuo', nettoAnnuo, 'totale'),
    ],

    totali: {
      contributi: contributi.totale,
      irpefNetta,
      addizionali: addizionaleRegionale + addizionaleComunale,
      prelievoFiscale,
      prelievoTotale,
      integrazioni,
      nettoAnnuo,
      nettoMensile: nettoAnnuo / mensilita,
      aliquotaEffettiva: prelievoTotale / ral,
    },

    // Cose che l'interfaccia deve dire, non nascondere.
    avvertenze: [
      'Il netto mensile è una media: le detrazioni si spalmano su 12 mensilità, quindi la tredicesima è tassata quasi piena e vale meno della media.',
      'Le addizionali sono calcolate per competenza sull\'anno corrente; nella realtà si versano come saldo dell\'anno precedente più acconto.',
      ...(detrazioniTotali > irpefLorda
        ? ['Le detrazioni superano l\'imposta lorda: l\'eccedenza non è rimborsata (incapienza).']
        : []),
      ...(ral > parametri.contributi_previdenziali.massimale.importo
        ? ['RAL oltre il massimale contributivo: il risultato vale solo per iscritti privi di anzianità al 31/12/1995.']
        : []),
    ],
  };
}

/**
 * L'esenzione comunale è una soglia secca, non una franchigia: superata la
 * soglia l'addizionale è dovuta sull'intero imponibile. È la ragione del salto
 * di importo che si osserva subito sopra la soglia.
 */
function calcolaAddizionaleComunale(imponibile, addizionale) {
  const esenzione = addizionale.esenzione;
  if (esenzione) {
    if (esenzione.tipo === 'soglia_secca') {
      if (imponibile <= esenzione.soglia) return 0;
    } else if (esenzione.tipo === 'franchigia') {
      return applicaScaglioni(Math.max(0, imponibile - esenzione.soglia), addizionale);
    }
  }
  return applicaScaglioni(imponibile, addizionale);
}

function voce(chiave, etichetta, importo, tipo) {
  return { chiave, etichetta, importo, tipo };
}

export const _interni = {
  applicaScaglioni,
  calcolaContributi,
  calcolaDetrazioneLavoroDipendente,
  calcolaSommaIntegrativa,
  calcolaUlterioreDetrazione,
  calcolaTrattamentoIntegrativo,
  calcolaAddizionaleComunale,
};
