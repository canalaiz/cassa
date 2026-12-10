import { formatEuro } from '../lib/format';

export interface SummaryValues {
  totaleInizio: number | null;
  spese: number | null;
  versamenti: number | null;
  prelievi: number | null;
  totaleFine: number | null;
}

const ROWS: {
  label: string;
  key: keyof SummaryValues;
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

/**
 * Riepilogo mensile:
 *  1) "Versamenti Mese": flusso netto per persona (Versamento + Spesa propri
 *     soldi − Prelievo, records del mese)
 *  2) "Totale Mese": totale inizio, spese, versamenti, prelievi, totale fine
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
                  <td>{v === null ? '—' : formatEuro(v)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
