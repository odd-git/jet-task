/**
 * Tabella di verifica: stampa la cascata per una serie di RAL campione.
 *
 * Le RAL non sono scelte a caso: cadono sulle discontinuità del sistema
 * (soglie degli scaglioni, fine del trattamento integrativo, confini del cuneo
 * fiscale, soglie di esenzione comunale, prima fascia INPS). Se il modello
 * sbaglia un salto, si vede qui.
 *
 * Uso: node verifica.mjs [comune]
 */

import { calcolaNetto } from './calcolo.js';
import parametri from './dati/parametri-2026.js';

const comune = process.argv[2] ?? 'milano';

// Ogni valore è scelto per attraversare una discontinuità:
//  ~9.400  capienza del trattamento integrativo (reddito ~8.500)
//  ~16.500 uscita dal trattamento integrativo (reddito 15.000)
//  ~22.000 confine somma integrativa / ulteriore detrazione (reddito 20.000)
//  ~25.300 soglia secca addizionale comunale Milano (reddito 23.000)
//  ~27.500 incremento di 65 € e primo scaglione IRPEF (reddito 25.000 / 28.000)
//  ~35.200 inizio decrescita ulteriore detrazione (reddito 32.000)
//  ~44.000 fine ulteriore detrazione (reddito 40.000)
//  ~55.000 fine detrazione art. 13 (reddito 50.000)
//  ~61.900 prima fascia INPS (56.224)
const RAL_CAMPIONE = [
  9000, 9500, 12000, 16000, 16500, 17000, 20000, 21500, 22500,
  25000, 25500, 27000, 28000, 30000, 33000, 35500, 40000,
  43500, 44500, 50000, 55500, 61000, 62500, 70000, 100000, 130000,
];

const eur = (n) =>
  n.toLocaleString('it-IT', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const pct = (n) => (n * 100).toFixed(1) + '%';

const col = (v, w, right = true) =>
  right ? String(v).padStart(w) : String(v).padEnd(w);

console.log(`\nAnno d'imposta ${parametri._meta.anno_imposta} — ${parametri.comuni[comune].nome}\n`);

const intestazioni = [
  ['RAL', 8], ['Contrib.', 9], ['Imponib.', 9], ['IRPEF lda', 10],
  ['Detraz.', 9], ['IRPEF net', 10], ['Addiz.', 8], ['Integraz.', 10],
  ['NETTO', 9], ['/mese', 8], ['Al.eff.', 8],
];
console.log(intestazioni.map(([t, w]) => col(t, w)).join(' '));
console.log(intestazioni.map(([, w]) => '-'.repeat(w)).join(' '));

let nettoPrecedente = null;
let ralPrecedente = null;

for (const ral of RAL_CAMPIONE) {
  const r = calcolaNetto({ ral, comune, mensilita: 13 }, parametri);
  const v = Object.fromEntries(r.voci.map((x) => [x.chiave, x.importo]));
  const t = r.totali;

  const detrazioni = v.detrazione_art13 + v.ulteriore_detrazione;

  console.log(
    [
      col(eur(ral), 8), col(eur(t.contributi), 9), col(eur(v.imponibile), 9),
      col(eur(v.irpef_lorda), 10), col(eur(detrazioni), 9), col(eur(v.irpef_netta), 10),
      col(eur(t.addizionali), 8), col(eur(t.integrazioni), 10),
      col(eur(t.nettoAnnuo), 9), col(eur(t.nettoMensile), 8), col(pct(t.aliquotaEffettiva), 8),
    ].join(' ')
  );

  // Controllo di monotonia: un euro lordo in più non può far scendere il netto
  // di più di quanto sia strutturalmente previsto. Le uniche discese ammesse
  // sono le discontinuità note (soglia secca comunale, uscita dal cuneo).
  if (nettoPrecedente !== null && t.nettoAnnuo < nettoPrecedente) {
    console.log(
      `         ^ ATTENZIONE: netto in calo rispetto a RAL ${eur(ralPrecedente)} ` +
      `(${eur(t.nettoAnnuo - nettoPrecedente)} €) — verificare che sia una discontinuità attesa`
    );
  }
  nettoPrecedente = t.nettoAnnuo;
  ralPrecedente = ral;
}

// --- Controlli di coerenza --------------------------------------------------

console.log('\nControlli di coerenza:');

const controlli = [];

function verifica(nome, esito, dettaglio = '') {
  controlli.push({ nome, esito, dettaglio });
}

// 1. Identità di bilancio: netto = RAL - prelievi + integrazioni
for (const ral of RAL_CAMPIONE) {
  const r = calcolaNetto({ ral, comune, mensilita: 13 }, parametri);
  const atteso = ral - r.totali.prelievoTotale + r.totali.integrazioni;
  if (Math.abs(atteso - r.totali.nettoAnnuo) > 0.01) {
    verifica('identità di bilancio', false, `RAL ${ral}`);
  }
}
if (!controlli.some((c) => c.nome === 'identità di bilancio')) {
  verifica('identità di bilancio (netto = RAL − prelievi + integrazioni)', true);
}

// 2. IRPEF netta mai negativa (incapienza gestita)
const negativi = RAL_CAMPIONE.filter((ral) => {
  const r = calcolaNetto({ ral, comune, mensilita: 13 }, parametri);
  return r.voci.find((v) => v.chiave === 'irpef_netta').importo < 0;
});
verifica('IRPEF netta mai negativa (incapienza)', negativi.length === 0, negativi.join(', '));

// 3. Discontinuità della soglia secca comunale
const soglia = parametri.comuni[comune].addizionale.esenzione.soglia;
const aliquotaCom = parametri.comuni[comune].addizionale.scaglioni[0].aliquota;
// Cerco la RAL che produce un imponibile appena sopra la soglia.
const ralSoglia = soglia / (1 - parametri.contributi_previdenziali.aliquota_dipendente);
const sotto = calcolaNetto({ ral: ralSoglia - 100, comune, mensilita: 13 }, parametri);
const sopra = calcolaNetto({ ral: ralSoglia + 100, comune, mensilita: 13 }, parametri);
const saltoAtteso = soglia * aliquotaCom;
const saltoOsservato =
  sopra.voci.find((v) => v.chiave === 'add_comunale').importo -
  sotto.voci.find((v) => v.chiave === 'add_comunale').importo;
verifica(
  `salto della soglia secca comunale (~${eur(saltoAtteso)} €)`,
  saltoOsservato > saltoAtteso * 0.9,
  `osservato ${eur(saltoOsservato)} €`
);

// 4. Il trattamento integrativo non spetta sotto la capienza
const bassa = calcolaNetto({ ral: 9000, comune, mensilita: 13 }, parametri);
const media = calcolaNetto({ ral: 14000, comune, mensilita: 13 }, parametri);
verifica(
  'trattamento integrativo: assente a RAL 9.000, presente a RAL 14.000',
  bassa.voci.find((v) => v.chiave === 'trattamento_integrativo').importo === 0 &&
    media.voci.find((v) => v.chiave === 'trattamento_integrativo').importo > 0
);

// 5. L'ulteriore detrazione si azzera esattamente a 40.000 di reddito complessivo
const ral40k = 40000 / (1 - parametri.contributi_previdenziali.aliquota_dipendente);
const a40k = calcolaNetto({ ral: ral40k, comune, mensilita: 13 }, parametri);
verifica(
  'ulteriore detrazione azzerata a 40.000 € di reddito complessivo',
  Math.abs(a40k.voci.find((v) => v.chiave === 'ulteriore_detrazione').importo) < 1
);

for (const c of controlli) {
  console.log(`  ${c.esito ? 'OK  ' : 'FAIL'} ${c.nome}${c.dettaglio ? ` — ${c.dettaglio}` : ''}`);
}
console.log();
