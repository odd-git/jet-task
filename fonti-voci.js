/**
 * Collega ogni voce della cascata alla propria fonte normativa.
 *
 * Perché un modulo a parte:
 *  - `calcolo.js` è validato e non si tocca;
 *  - `app.js` non deve conoscere il dominio fiscale.
 * Questo file contiene solo il *collegamento* fra la chiave di una voce e i
 * campi `_fonte` / `_nota` già presenti nei parametri: i testi non sono
 * duplicati qui, sono letti da lì. Aggiornare una fonte in un posto solo.
 */

/** Scarta i valori assenti e appiattisce, così le voci senza nota non lasciano buchi. */
function righe(...valori) {
  return valori.filter((v) => typeof v === 'string' && v.trim() !== '');
}

/**
 * @param {string} chiave      `voce.chiave` restituita da calcolaNetto
 * @param {object} parametri   i parametri dell'anno d'imposta
 * @param {object} contesto    `{ comune, regione }` come chiavi dei parametri
 * @returns {{titolo: string, corpo: string[]}|null} null se la voce non ha una fonte da mostrare
 */
export function fontePerVoce(chiave, parametri, contesto) {
  const contributi = parametri.contributi_previdenziali;
  const cuneo = parametri.cuneo_fiscale;
  const comune = parametri.comuni[contesto.comune];
  const regione = parametri.regioni[contesto.regione];

  switch (chiave) {
    case 'contributi_ivs':
      return {
        titolo: 'Contributi previdenziali',
        corpo: righe(
          contributi._fonte,
          contributi._varianti?.con_cigs?._nota
        ),
      };

    case 'contributi_agg':
      return {
        titolo: 'Contributo aggiuntivo 1%',
        corpo: righe(contributi.contributo_aggiuntivo._nota),
      };

    case 'imponibile':
      return {
        titolo: 'Imponibile fiscale',
        corpo: righe(
          'La RAL al netto dei contributi previdenziali. È la base su cui si calcolano IRPEF e addizionali — non la RAL.',
          cuneo._base_reddito
        ),
      };

    case 'irpef_lorda':
      return {
        titolo: 'IRPEF lorda',
        corpo: righe(parametri.irpef._fonte, parametri.irpef._controprova),
      };

    case 'detrazione_art13':
      return {
        titolo: 'Detrazione per lavoro dipendente',
        corpo: righe(
          parametri.detrazione_lavoro_dipendente._fonte,
          parametri.detrazione_lavoro_dipendente.incremento?._nota
        ),
      };

    case 'ulteriore_detrazione':
      return {
        titolo: 'Ulteriore detrazione',
        corpo: righe(
          cuneo._fonte,
          cuneo._vigenza,
          cuneo.ulteriore_detrazione._natura,
          cuneo.ulteriore_detrazione._formula
        ),
      };

    case 'irpef_netta':
      return {
        titolo: 'IRPEF netta',
        corpo: righe(
          'Imposta lorda meno le detrazioni spettanti. Le detrazioni non generano credito: si fermano alla capienza dell’imposta, quindi questa riga non scende mai sotto zero.'
        ),
      };

    case 'add_regionale':
      return {
        titolo: `Addizionale regionale ${regione.nome}`,
        corpo: righe(
          regione._fonte,
          regione.addizionale.modalita === 'per_scaglioni'
            ? 'Progressiva per scaglioni: ogni aliquota colpisce la sola quota di reddito interna al proprio scaglione.'
            : 'Aliquota unica applicata all’intero reddito imponibile.',
          regione.addizionale._agevolazione_non_implementata
        ),
      };

    case 'add_comunale':
      return {
        titolo: `Addizionale comunale ${comune.nome}`,
        corpo: righe(comune._fonte, comune.addizionale.esenzione?._nota),
      };

    case 'trattamento_integrativo':
      return {
        titolo: 'Trattamento integrativo',
        corpo: righe(
          parametri.trattamento_integrativo._fonte,
          parametri.trattamento_integrativo._natura,
          parametri.trattamento_integrativo._condizione_capienza
        ),
      };

    case 'somma_integrativa':
      return {
        titolo: 'Somma integrativa',
        corpo: righe(
          cuneo._fonte,
          cuneo._vigenza,
          cuneo.somma_integrativa._natura,
          cuneo.somma_integrativa._regola_percentuale
        ),
      };

    default:
      // `ral` e `netto_annuo` non hanno una norma: sono l'inizio e la fine.
      return null;
  }
}
