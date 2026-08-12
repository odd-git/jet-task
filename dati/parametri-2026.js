/**
 * Parametri fiscali e contributivi per anno d'imposta.
 *
 * Modulo JS anziché JSON: fetch() di un file locale è bloccato da file://,
 * e importarlo come modulo evita del tutto quella strada. La pagina va
 * comunque servita via http(s), perché anche gli script type="module" sono
 * soggetti a CORS e un'origine file:// è opaca.
 *
 * Ogni blocco porta il proprio campo _fonte. Nessun valore va modificato
 * senza aggiornare la fonte corrispondente in 02-ricerca/01-fonti.md.
 */

export default {
  "_meta": {
    "anno_imposta": 2026,
    "verificato_il": "2026-08-11",
    "nota": "Ogni blocco porta il proprio campo _fonte. I parametri sono dati versionati per anno d'imposta: la logica di calcolo non deve contenere numeri.",
    "unita": "Le aliquote sono espresse come frazioni decimali (0.23 = 23%). Gli importi sono in euro."
  },
  "irpef": {
    "_fonte": "Agenzia delle Entrate, scheda 'Aliquote e calcolo dell'IRPEF', aggiornata 13/01/2026. Riduzione 35%->33% da L. 199/2025 (Legge di Bilancio 2026).",
    "_controprova": "0.23*28000 + 0.33*22000 = 13700, coincide con l'imposta a 50.000 euro pubblicata da AdE.",
    "modalita": "per_scaglioni",
    "scaglioni": [
      {
        "fino_a": 28000,
        "aliquota": 0.23
      },
      {
        "fino_a": 50000,
        "aliquota": 0.33
      },
      {
        "fino_a": null,
        "aliquota": 0.43
      }
    ],
    "_fuori_perimetro": "Sterilizzazione del beneficio oltre 200.000 euro di reddito complessivo (art. 1 commi 3-4 L. 199/2025): non implementata."
  },
  "detrazione_lavoro_dipendente": {
    "_fonte": "Art. 13 TUIR, testo coordinato aggiornato 23/05/2026. Importi e formule non modificati dalla L. 199/2025.",
    "fasce": [
      {
        "fino_a": 15000,
        "tipo": "importo_fisso",
        "importo": 1955,
        "minimo_garantito": 690,
        "minimo_garantito_tempo_determinato": 1380
      },
      {
        "fino_a": 28000,
        "tipo": "base_piu_quota_decrescente",
        "base": 1910,
        "quota": 1190,
        "riferimento": 28000,
        "divisore": 13000,
        "_formula": "1910 + 1190 * (28000 - R) / 13000"
      },
      {
        "fino_a": 50000,
        "tipo": "base_per_rapporto",
        "base": 1910,
        "riferimento": 50000,
        "divisore": 22000,
        "_formula": "1910 * (50000 - R) / 22000"
      },
      {
        "fino_a": null,
        "tipo": "importo_fisso",
        "importo": 0
      }
    ],
    "incremento": {
      "_nota": "Aumento di 65 euro previsto dall'art. 13, comma 1, ultimo periodo, del TUIR (periodo inserito dalla L. 234/2021) per reddito complessivo superiore a 25.000 e non superiore a 35.000 euro. Confermato vigente nel 2026.",
      "importo": 65,
      "reddito_oltre": 25000,
      "reddito_fino_a": 35000
    }
  },
  "cuneo_fiscale": {
    "_fonte": "L. 207/2024 art. 1 commi 4-9; circolare Agenzia delle Entrate n. 4 del 16/05/2025.",
    "_vigenza": "Misura strutturale: il testo vigente su Normattiva non contiene limitazioni temporali. Confermata operativamente dalle voci in busta paga di gennaio 2026.",
    "_base_reddito": "Reddito complessivo ai sensi del comma 9: al netto del reddito dell'abitazione principale e pertinenze, sommata la quota esente impatriati/ricercatori. Nel caso standard coincide con RAL meno contributi.",
    "somma_integrativa": {
      "_natura": "NON concorre alla formazione del reddito: si somma al netto, non riduce l'imposta.",
      "limite_reddito_complessivo": 20000,
      "_regola_percentuale": "La fascia si individua sul reddito di lavoro dipendente rapportato all'intero anno (comma 5); la percentuale si applica poi al reddito effettivamente percepito.",
      "fasce": [
        {
          "fino_a": 8500,
          "percentuale": 0.071
        },
        {
          "fino_a": 15000,
          "percentuale": 0.053
        },
        {
          "fino_a": null,
          "percentuale": 0.048
        }
      ]
    },
    "ulteriore_detrazione": {
      "_natura": "Detrazione dall'imposta lorda, soggetta al limite di capienza.",
      "reddito_oltre": 20000,
      "reddito_fino_a": 40000,
      "importo_pieno": 1000,
      "decrescita_oltre": 32000,
      "riferimento": 40000,
      "divisore": 8000,
      "_formula": "R <= 32000 ? 1000 : 1000 * (40000 - R) / 8000"
    }
  },
  "trattamento_integrativo": {
    "_fonte": "D.l. 3/2020 art. 1, come modificato dalla L. 207/2024. Nota 9 della circolare AdE 4/2025.",
    "_natura": "NON riduce l'imposta: si somma al netto.",
    "importo": 1200,
    "limite_reddito_complessivo": 15000,
    "_condizione_capienza": "Spetta solo se l'imposta lorda sui redditi di lavoro dipendente supera la detrazione art. 13. Nel caso standard equivale a reddito complessivo superiore a ~8.500 euro.",
    "fascia_estesa": {
      "_nota": "Fascia 15.001-28.000: spetta solo se la somma delle detrazioni (artt. 12, 13, 15 lett. a/b per mutui ante-2022) supera l'imposta lorda, nel limite della differenza. Nel caso standard (nessun familiare a carico, nessun mutuo) non si verifica mai.",
      "reddito_oltre": 15000,
      "reddito_fino_a": 28000,
      "importo_massimo": 1200,
      "implementata": false
    }
  },
  "contributi_previdenziali": {
    "_fonte": "Aliquota IVS FPLD: fonti professionali concordi (33% totale, 23,81% datore + 9,19% lavoratore). Conferma su fonte INPS primaria non ottenuta.",
    "aliquota_dipendente": 0.0919,
    "_varianti": {
      "con_cigs": {
        "aliquota": 0.0949,
        "_nota": "Aggiunge lo 0,30% di contributo CIGS a carico del lavoratore, dovuto dalle aziende nel campo di applicazione CIGS oltre i 15 dipendenti. Non è il caso assunto."
      }
    },
    "contributo_aggiuntivo": {
      "aliquota": 0.01,
      "soglia_prima_fascia": 56224,
      "_nota": "Si applica alla sola quota eccedente la prima fascia di retribuzione pensionabile. Valore 2026 concorde ma non confermato su circolare INPS dedicata ai dipendenti."
    },
    "massimale": {
      "importo": 122295,
      "_nota": "Applicabile ai soli iscritti privi di anzianità contributiva al 31/12/1995. Fonte secondaria singola: sopra questa soglia il calcolo non è garantito."
    }
  },
  "regioni": {
    "lombardia": {
      "_fonte": "Dipartimento Finanze (pubblicato 28/01/2026) e Regione Lombardia. Base normativa: art. 72 comma 1 l.r. 14/07/2003 n. 10.",
      "nome": "Lombardia",
      "addizionale": {
        "modalita": "per_scaglioni",
        "scaglioni": [
          {
            "fino_a": 15000,
            "aliquota": 0.0123
          },
          {
            "fino_a": 28000,
            "aliquota": 0.0158
          },
          {
            "fino_a": 50000,
            "aliquota": 0.0172
          },
          {
            "fino_a": null,
            "aliquota": 0.0173
          }
        ],
        "esenzione": null
      }
    },
    "veneto": {
      "_fonte": "Dipartimento Finanze (pubblicato 22/01/2026). Base normativa: d.lgs. 68/2011 art. 6 e l.r. 19/2005 come modificata dalla l.r. 30/2022.",
      "nome": "Veneto",
      "addizionale": {
        "modalita": "aliquota_su_intero_reddito",
        "scaglioni": [
          {
            "fino_a": null,
            "aliquota": 0.0123
          }
        ],
        "esenzione": null,
        "_agevolazione_non_implementata": "Aliquota ridotta 0,90% per soggetti disabili o con familiare disabile a carico e imponibile fino a 50.000 euro. Fuori perimetro: la consegna esclude le agevolazioni."
      }
    }
  },
  "comuni": {
    "milano": {
      "_fonte": "Comune di Milano; Dipartimento Finanze.",
      "nome": "Milano",
      "regione": "lombardia",
      "default": true,
      "addizionale": {
        "modalita": "aliquota_su_intero_reddito",
        "scaglioni": [
          {
            "fino_a": null,
            "aliquota": 0.008
          }
        ],
        "esenzione": {
          "tipo": "soglia_secca",
          "soglia": 23000,
          "_nota": "NON è una franchigia: superata la soglia l'addizionale è dovuta sull'intero imponibile, non sulla sola eccedenza. Genera una discontinuità di circa 184 euro."
        }
      }
    },
    "vicenza": {
      "_fonte": "Delibera comunale n. 134 del 22/12/2025, pubblicata dal MEF il 19/01/2026.",
      "nome": "Vicenza",
      "regione": "veneto",
      "default": false,
      "addizionale": {
        "modalita": "aliquota_su_intero_reddito",
        "scaglioni": [
          {
            "fino_a": null,
            "aliquota": 0.008
          }
        ],
        "esenzione": {
          "tipo": "soglia_secca",
          "soglia": 15000,
          "_nota": "Natura di soglia secca assunta per analogia con Milano: non verificata sul testo della delibera."
        }
      }
    }
  }
};
