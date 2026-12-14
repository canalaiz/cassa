import { formatEuro } from '../lib/format';

export interface SummaryValues {
  totaleInizio: number | null;
  spese: number | null;
  versamenti: number | null;
  prelievi: number | null;
  totaleFine: number | null;
  /** Spese di tipo Extra: fuori dai calcoli di cassa */
  speseExtra: number | null;
}

const ROWS: {
  label: string;
  key: Exclude<keyof SummaryValues, 'speseExtra'>;
  strong?: boolean;
}[] = [
  { label: 'Totale Inizio', key: 'totaleInizio', strong: true },
  { label: 'Spese', key: 'spese' },
  { label: 'Versamenti', key: 'versamenti' },
  { label: 'Prelievi', key: 'prelievi' },
  { label: 'Totale fine', key: 'totaleFine', strong: true },
];

interface RiepilogoMensileProps {
  values: SummaryValues;
  /** Versamenti Mese: una riga per attore configurato (Impostazioni → Persone) */
  perPersona: { nome: string; valore: number }[];
}

const formatOrDash = (v: number | null): string =>
  v === null ? '—' : formatEuro(v);

/**
 * Riepilogo mensile:
 *  1) "Versamenti Mese": flusso netto per persona (Versamento + Spesa propri
 *     soldi − Prelievo, records del mese)
 *  2) "Totale Mese": totale inizio, spese, versamenti, prelievi, totale fine
 *  3) "Spese Mese": spese di cassa + spese Extra (conteggiate a parte)
 */
export default function RiepilogoMensile({
  values,
  perPersona,
}: RiepilogoMensileProps) {
  return (
    <div>
      <div className="summary-block">
        <h3 className="summary-block-title">Versamenti Mese</h3>
        {perPersona.length === 0 ? (
          <p className="muted">
            Nessuna persona configurata (Impostazioni → Persone).
          </p>
        ) : (
          <table className="summary-table">
            <tbody>
              {perPersona.map((p) => (
                <tr key={p.nome}>
                  <td>{p.nome}</td>
                  <td>{formatEuro(p.valore)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="summary-block">
        <h3 className="summary-block-title">Totale Mese</h3>
        <table className="summary-table">
          <tbody>
            {ROWS.map((row) => {
              const v = values[row.key];
              return (
                <tr key={row.key} className={row.strong ? 'summary-strong' : ''}>
                  <td>{row.label}</td>
                  <td>{formatOrDash(v)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="summary-block">
        <h3 className="summary-block-title">Spese Mese</h3>
        <table className="summary-table">
          <tbody>
            <tr>
              <td>Spese totali</td>
              <td>{formatOrDash(values.spese)}</td>
            </tr>
            <tr>
              <td>Spese extra</td>
              <td>{formatOrDash(values.speseExtra)}</td>
            </tr>
            <tr className="summary-strong">
              <td>Totale spese</td>
              <td>
                {formatOrDash(
                  values.spese === null || values.speseExtra === null
                    ? null
                    : values.spese + values.speseExtra,
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
