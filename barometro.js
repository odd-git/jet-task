/**
 * Il bicchiere: quanto della RAL ti resta davvero, disegnato.
 *
 * L'idea è che il grafico *sia* il dato invece di commentarlo. Il livello del
 * liquido è la quota di RAL che arriva in tasca (netto ÷ lordo): il vuoto in
 * cima è, letteralmente, quello che se ne va. Non serve spiegare la
 * correlazione, perché il disegno è la correlazione.
 *
 * Tre vincoli di disegno, imparati a caro prezzo:
 *  - ogni riga è larga esattamente 11 caratteri e usa solo glifi a larghezza
 *    singola, altrimenti in monospazio il bicchiere traballa;
 *  - l'altezza è fissa qualunque sia il livello, così il layout non salta
 *    quando cambia il risultato;
 *  - si muovono solo le bollicine che salgono e i cubetti che oscillano di
 *    una colonna: tutto il resto sta fermo.
 *
 * Il caso limite è il più bello: sotto i ~9.500 euro di RAL le integrazioni
 * superano il prelievo, la quota supera il 100% e il bicchiere trabocca. È un
 * fatto del sistema fiscale italiano, non un errore di arrotondamento.
 */

const ALTEZZA = 8; // righe di interno
const LARGHEZZA = 5; // colonne di interno
const COLONNE = 13; // larghezza totale di ogni riga, cannuccia e fetta comprese

// La cannuccia esce dall'ultima colonna interna e si piega verso destra sopra
// l'orlo: le due righe fuori dal bicchiere sono allineate a quella colonna,
// altrimenti si legge come due segni scollegati invece che come un oggetto solo.
const CANNUCCIA_ESTERNA = ['        /', '       /'];

// Bollicine che salgono: riga contata dal basso, colonna nell'interno.
const BOLLE = [
  { riga: 0, colonna: 1 },
  { riga: 1, colonna: 3 },
  { riga: 2, colonna: 2 },
];

// Cubetti di ghiaccio, larghi due caratteri perché uno solo si legge come un
// refuso. Il carattere è `░` contro il `▓` del liquido: stessa famiglia di
// blocchi, tonalità più chiara, larghezza singola garantita.
//
// `inizio` elenca la colonna di partenza per i due frame: le posizioni sono
// scritte, non calcolate con un'aritmetica da correggere ai bordi — un cubetto
// che sborda verrebbe schiacciato a un carattere solo e tornerebbe a leggersi
// come un refuso. Sfalsati e con derive opposte, così oscillano senza
// muoversi in blocco.
const GHIACCIO = [
  { sotto: 0, inizio: [0, 1] },
  { sotto: 1, inizio: [3, 2] },
  { sotto: 2, inizio: [1, 0] },
  { sotto: 3, inizio: [2, 3] },
];

// A bicchiere vuoto i cubetti non galleggiano più: si posano sul fondo, e
// smettono di oscillare — poggiati sul vetro non avrebbero motivo di muoversi.
// I due della fila inferiore restano fermi anche per non fondersi in un
// blocco unico quando quello di sopra si sposta.
const GHIACCIO_FONDO = [
  { dalBasso: 0, inizio: [0, 0] },
  { dalBasso: 0, inizio: [3, 3] },
  { dalBasso: 1, inizio: [1, 2] },
];

const BANDE = [
  { almeno: 1.0, frase: 'Trabocca: le integrazioni superano il prelievo.' },
  { almeno: 0.9, frase: 'Spritz pieno. Offri tu.' },
  { almeno: 0.8, frase: 'Ci scappa ancora l’aperitivo.' },
  { almeno: 0.72, frase: 'Mezzo pieno o mezzo vuoto, dipende dalla giornata.' },
  { almeno: 0.66, frase: 'Il ghiaccio si è sciolto.' },
  { almeno: 0.6, frase: 'Restano le olive.' },
  { almeno: 0.0001, frase: 'Resta il bicchiere.' },
  { almeno: -Infinity, frase: 'Restano i cubetti.' },
];

function frasePerQuota(quota) {
  return BANDE.find((b) => quota >= b.almeno).frase;
}

/** Ogni riga esce larga esattamente COLONNE: il monospazio non perdona. */
const riga = (testo) => testo.padEnd(COLONNE, ' ');

/**
 * Posa un cubetto largo due caratteri a partire dalla colonna indicata.
 *
 * Il clamp non è difensivismo: senza, una colonna di partenza pari all'ultima
 * scriverebbe in `celle[LARGHEZZA]`, allungando l'array e quindi la riga. La
 * larghezza fissa salterebbe per un cubetto messo male.
 */
function posaCubetto(celle, cubetto, frame) {
  const inizio = Math.min(
    LARGHEZZA - 2,
    cubetto.inizio[frame % cubetto.inizio.length]
  );
  celle[inizio] = '░';
  celle[inizio + 1] = '░';
}

function disegnaBicchiere(quota, frame) {
  const trabocca = quota > 1;
  // Il bicchiere si svuota solo a quota nulla. Non è raggiungibile dai numeri
  // veri — la quota tende a ~54,5% sulle RAL altissime e non scende oltre —
  // ma lasciare il caso scoperto significherebbe disegnare male uno stato che
  // il modello sa comunque rappresentare.
  const vuoto = quota <= 0;
  const pieno = vuoto ? 0 : Math.min(ALTEZZA, Math.max(1, Math.round(quota * ALTEZZA)));
  const bolla = BOLLE[frame % BOLLE.length];

  // Il ghiaccio si dirada quando il bicchiere è basso. Con quattro cubetti
  // fissi, sotto una certa quota ogni riga di liquido ne conteneva uno e la
  // bevanda spariva sotto il ghiaccio: restava un bicchiere di cubetti. La
  // regola tiene almeno metà delle righe di liquido libere.
  const righeLiquide = trabocca ? pieno : pieno - 1;
  const cubettiVisibili = Math.min(GHIACCIO.length, Math.ceil(righeLiquide / 2));

  const righe = CANNUCCIA_ESTERNA.map(riga);

  // Orlo con la fetta d'arancia appoggiata sopra. Oltre il 100% il bicchiere è
  // già pieno e il livello non può salire: senza un segno di troppopieno il
  // caso limite sarebbe indistinguibile da un bicchiere semplicemente colmo.
  righe.push(riga('  .' + (trabocca ? '~'.repeat(LARGHEZZA) : '-'.repeat(LARGHEZZA)) + '.(o)'));

  for (let i = 0; i < ALTEZZA; i++) {
    const dalBasso = ALTEZZA - 1 - i;
    let interno;

    const cubettiSulFondo = vuoto
      ? GHIACCIO_FONDO.filter((c) => c.dalBasso === dalBasso)
      : [];

    if (cubettiSulFondo.length > 0) {
      const celle = ' '.repeat(LARGHEZZA).split('');
      for (const cubetto of cubettiSulFondo) posaCubetto(celle, cubetto, frame);
      interno = celle.join('');
    } else if (dalBasso >= pieno) {
      // Sopra il livello: quello che se ne va. Ci passa la cannuccia.
      interno = ' '.repeat(LARGHEZZA - 1) + '/';
    } else if (dalBasso === pieno - 1 && !trabocca) {
      interno = '~'.repeat(LARGHEZZA); // pelo del liquido
    } else {
      const celle = '▓'.repeat(LARGHEZZA).split('');

      // Ghiaccio prima delle bollicine: se un cubetto occupa già la cella, la
      // bollicina cede il posto invece di bucarlo.
      const primaRiga = trabocca ? pieno - 1 : pieno - 2;
      for (const cubetto of GHIACCIO.slice(0, cubettiVisibili)) {
        const rigaCubetto = primaRiga - cubetto.sotto;
        if (rigaCubetto < 0 || dalBasso !== rigaCubetto) continue;
        posaCubetto(celle, cubetto, frame);
      }

      if (righeLiquide > 0 && dalBasso === bolla.riga % righeLiquide) {
        if (celle[bolla.colonna] === '▓') celle[bolla.colonna] = 'o';
      }

      interno = celle.join('');
    }

    // Le gocce che colano stanno sulla prima riga sotto l'orlo.
    const bordo = trabocca && i === 0 ? [' ,|', '|,'] : ['  |', '|'];
    righe.push(riga(bordo[0] + interno + bordo[1]));
  }

  righe.push(riga("  '" + '-'.repeat(LARGHEZZA) + "'"));
  return righe.join('\n');
}

/**
 * Avvia (o riavvia) il bicchiere.
 *
 * @param {object} elementi  `{ contenitore, disegno, quota, testo }` (nodi DOM)
 * @param {object} dati      `{ ral, nettoAnnuo }`
 * @returns {Function} funzione per fermare l'animazione
 */
export function mostraBarometro(elementi, { ral, nettoAnnuo }) {
  const { contenitore, disegno, quota: nodoQuota, testo } = elementi;

  // Si usa netto ÷ RAL, non l'aliquota effettiva: così le integrazioni che si
  // sommano al netto entrano nel conto, ed è il motivo per cui il bicchiere
  // può traboccare sulle RAL basse.
  const quota = nettoAnnuo / ral;
  const percentuale = new Intl.NumberFormat('it-IT', {
    maximumFractionDigits: 0,
  }).format(quota * 100);

  disegno.textContent = disegnaBicchiere(quota, 0);
  // Solo il numero: l'etichetta che lo spiega è statica nel markup, così il
  // testo non può allargare il pannello oltre la sua misura.
  nodoQuota.textContent = `${percentuale}%`;
  testo.textContent = frasePerQuota(quota);
  contenitore.hidden = false;

  // Meno movimento richiesto: il bicchiere resta fermo. Il dato sta nel
  // livello, non nelle bollicine.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return () => {};
  }

  let frame = 0;
  const timer = setInterval(() => {
    frame += 1;
    disegno.textContent = disegnaBicchiere(quota, frame);
  }, 900);

  return () => clearInterval(timer);
}
