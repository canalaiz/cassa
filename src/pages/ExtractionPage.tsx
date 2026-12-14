import { useEffect, useRef, useState } from 'react';
import Modal from '../components/Modal';
import RiepilogoMensile, { SummaryValues } from '../components/RiepilogoMensile';
import { readSheetRaw, writeSheet } from '../lib/google-sheets';
import { formatEuro } from '../lib/format';
import {
  computeTotaleInizio,
  extractByMonth,
  EditableMovement,
  ExtractResult,
  flowsMesePerPersone,
  sumMese,
} from '../lib/extract';
import { getPersone } from '../lib/persone';
import { getActiveSheet } from '../lib/active-sheet';
import { TIPO, TIPOLOGIE, TIPO_CLASS, Tipologia } from '../lib/tipologie';

const MONTHS_IT = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];

// Ordine colonne dell'output (vedi extract.ts): [data, persona, importo, tipologia, causale]
const OUT_DATE = 0;
const OUT_PERSON = 1;
const OUT_AMOUNT = 2;
const OUT_TYPE = 3;
const OUT_REASON = 4;

const tipoClass = (t: string): string =>
  (TIPOLOGIE as readonly string[]).includes(t)
    ? TIPO_CLASS[t as Tipologia]
    : '';

function formatAmount(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n) || raw.trim() === '') return raw;
  return formatEuro(n);
}

const EMPTY_SUMMARY: SummaryValues = {
  totaleInizio: null,
  spese: null,
  versamenti: null,
  prelievi: null,
  totaleFine: null,
  speseExtra: null,
};

interface ExtractionPageProps {
  accessToken: string;
  onNewMovement: () => void;
  onEdit: (m: EditableMovement) => void;
  /** true quando la pagina è quella mostrata (per ricaricare al ritorno) */
  visible: boolean;
}

export default function ExtractionPage({
  accessToken,
  onNewMovement,
  onEdit,
  visible,
}: ExtractionPageProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractResult | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  // Tipologie attive nel filtro (default: tutte)
  const [activeTipi, setActiveTipi] = useState<Set<string>>(
    () => new Set<string>(TIPOLOGIE),
  );
  const [summaryOpen, setSummaryOpen] = useState(false);
  // Riga (numero foglio) in fase di eliminazione: blocca i bottoni
  const [deletingRow, setDeletingRow] = useState<number | null>(null);
  const [summaryValues, setSummaryValues] =
    useState<SummaryValues>(EMPTY_SUMMARY);
  const [perPersona, setPerPersona] = useState<
    { nome: string; valore: number }[]
  >([]);

  const activeSheet = getActiveSheet();

  const currentYear = now.getFullYear();
  const years = Array.from({ length: 13 }, (_, i) => currentYear - i);

  // Carica dati: corre anche al ritorno sulla pagina (visible), così
  // dopo un edit/eliminazione lista e riepilogo sono aggiornati.
  // Il guard `seq` scarta i carichi "superseded" (es. cambio mese veloce).
  const loadSeq = useRef(0);
  const loadData = async () => {
    if (!activeSheet?.spreadsheetId || !activeSheet.sheetTitle) return;
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    setExpanded(null);
    try {
      const raw = await readSheetRaw(
        accessToken,
        activeSheet.spreadsheetId,
        `${activeSheet.sheetTitle}!A:F`,
      );
      if (seq !== loadSeq.current) return;
      const p = { year, month };
      setResult(extractByMonth(raw, p));
        // Stesse formule del dashboard foglio:
        // Spese        = Spesa soldi cassa + Spesa propri soldi
        // Versamenti   = Versamento + Spesa propri soldi
        // Prelievi     = Prelievo
        // Totale fine  = Totale inizio − Spese + Versamenti − Prelievi
      const totaleInizio = computeTotaleInizio(raw, p);
      const spese = sumMese(raw, p, [
        TIPO.SPESA_SOLDI_CASSA,
        TIPO.SPESA_PROPRI_SOLDI,
      ]);
      const versamenti = sumMese(raw, p, [
        TIPO.VERSAMENTO,
        TIPO.SPESA_PROPRI_SOLDI,
      ]);
      const prelievi = sumMese(raw, p, [TIPO.PRELIEVO]);
      setSummaryValues({
        totaleInizio,
        spese,
        versamenti,
        prelievi,
        totaleFine: totaleInizio - spese + versamenti - prelievi,
        // Extra: solo informativa, non entra nei calcoli di cassa
        speseExtra: sumMese(raw, p, [TIPO.EXTRA]),
      });
      // Versamenti Mese: una riga per attore (Impostazioni → Persone)
      setPerPersona(flowsMesePerPersone(raw, p, getPersone()));
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setResult(null);
      setSummaryValues(EMPTY_SUMMARY);
      setPerPersona([]);
      setError(e instanceof Error ? e.message : 'Errore sconosciuto');
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    // Caricamento dati: loadData imposta subito lo stato di "loading",
    // ed è voluto
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    visible,
    accessToken,
    activeSheet?.spreadsheetId,
    activeSheet?.sheetTitle,
    year,
    month,
  ]);

  if (!activeSheet?.spreadsheetId || !activeSheet.sheetTitle) {
    return (
      <div className="container">
        <p className="muted">
          Nessun foglio attivo configurato. Usa l'ingranaggio in alto per
          sceglierlo dalle Impostazioni.
        </p>
      </div>
    );
  }

  const toggle = (ri: number) => setExpanded(expanded === ri ? null : ri);

  // Modifica: passa riga + valori al form (NewMovementPage in modalità edit)
  const buildEditable = (r: string[], sheetRow: number): EditableMovement => ({
    row: sheetRow,
    tipo: r[OUT_TYPE],
    importo: r[OUT_AMOUNT],
    data: r[OUT_DATE],
    persona: r[OUT_PERSON],
    causale: r[OUT_REASON],
  });

  // Eliminazione: conferma → svuota le celle A:F della riga → ricarica
  const handleDelete = async (r: string[], sheetRow: number) => {
    const ok = window.confirm(
      [
        'Eliminare il movimento?',
        '',
        `${r[OUT_DATE]} · ${r[OUT_PERSON]}`,
        `${r[OUT_TYPE]} · ${formatAmount(r[OUT_AMOUNT])}`,
      ].join('\n'),
    );
    if (!ok) return;
    setDeletingRow(sheetRow);
    setError(null);
    try {
      await writeSheet(
        accessToken,
        activeSheet.spreadsheetId,
        `${activeSheet.sheetTitle}!A${sheetRow}:F${sheetRow}`,
        [['', '', '', '', '', '']],
      );
      setExpanded(null);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore sconosciuto');
    } finally {
      setDeletingRow(null);
    }
  };

  const toggleTipo = (t: string) => {
    setExpanded(null);
    setActiveTipi((prev) => {
      const next = new Set(prev);
      if (next.has(t)) {
        next.delete(t);
      } else {
        next.add(t);
      }
      return next;
    });
  };

  // Ogni riga è associata al suo numero di riga nel foglio (serve per
  // modifica/eliminazione). Visibili: tutte se il filtro è vuoto o
  // "tutte attive", altrimenti solo le tipologie selezionate.
  const allTipiActive = TIPOLOGIE.every((t) => activeTipi.has(t));
  const shown = (result ? result.rows : [])
    .map((r, i) => ({ r, sheetRow: result!.sheetRows[i] }))
    .filter(
      ({ r }) =>
        activeTipi.size === 0 || allTipiActive || activeTipi.has(r[OUT_TYPE]),
    );

  return (
    <div className="container">
      <div className="extract-controls">
        <label className="extract-select">
          <span>Anno</span>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="extract-select">
          <span>Mese</span>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {MONTHS_IT.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="action-buttons">
          <button
            type="button"
            className="icon-btn action-btn"
            title="Riepilogo"
            aria-label="Apri riepilogo"
            onClick={() => setSummaryOpen(true)}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="6" y1="20" x2="6" y2="14" />
              <line x1="12" y1="20" x2="12" y2="8" />
              <line x1="18" y1="20" x2="18" y2="4" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn action-btn"
            title="Nuovo movimento"
            aria-label="Nuovo movimento"
            onClick={onNewMovement}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
      </div>

      <div className="tipo-chips" aria-label="Filtra per tipologia">
        {TIPOLOGIE.map((t) => (
          <button
            key={t}
            type="button"
            className={
              'tipo-chip ' +
              tipoClass(t) +
              (activeTipi.has(t) ? ' active' : '')
            }
            onClick={() => toggleTipo(t)}
            aria-pressed={activeTipi.has(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Caricamento…</p>}

      {!loading && !error && result && (
        <>
          <p className="muted extract-summary">
            {shown.length === 1
              ? '1 movimento'
              : `${shown.length} movimenti`}
            {' · '} {MONTHS_IT[month - 1]} {year}
          </p>

          {shown.length === 0 ? (
            <p className="muted">Nessun movimento per la selezione.</p>
          ) : (
            <>
              <p className="extract-hint">
                Tocca un movimento per modificarlo o eliminarlo.
              </p>

              <ul className="extract-cards">
                {shown.map(({ r, sheetRow }, ri) => (
                  <li
                    key={ri}
                    className={
                      tipoClass(r[OUT_TYPE]) +
                      (expanded === ri ? ' open' : '')
                    }
                  >
                    <button
                      className="extract-card-head"
                      onClick={() => toggle(ri)}
                      aria-expanded={expanded === ri}
                    >
                      <span
                        className="extract-day"
                        title={r[OUT_DATE]}
                      >
                        {r[OUT_DATE].slice(8)}
                      </span>
                      <span className="extract-person">
                        {r[OUT_PERSON]}
                        <span className="extract-type">
                          {' - '}
                          {r[OUT_TYPE]}
                        </span>
                      </span>
                      <span className="extract-amount">
                        {formatAmount(r[OUT_AMOUNT])}
                      </span>
                      {r[OUT_REASON] && (
                        <span className="extract-reason">
                          {r[OUT_REASON]}
                        </span>
                      )}
                    </button>
                    {expanded === ri && (
                      <div className="extract-card-body">
                        <div className="extract-card-actions">
                          <button
                            type="button"
                            className="card-action-btn"
                            disabled={deletingRow !== null}
                            onClick={() => onEdit(buildEditable(r, sheetRow))}
                          >
                            Modifica
                          </button>
                          <button
                            type="button"
                            className="card-action-btn danger"
                            disabled={deletingRow !== null}
                            onClick={() => handleDelete(r, sheetRow)}
                          >
                            {deletingRow === sheetRow
                              ? 'Elimino…'
                              : 'Elimina'}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {summaryOpen && (
        <Modal title="Riepilogo Mensile" onClose={() => setSummaryOpen(false)}>
          <RiepilogoMensile values={summaryValues} perPersona={perPersona} />
        </Modal>
      )}
    </div>
  );
}
