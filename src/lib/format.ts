/**
 * Formatta un numero come importo in euro, stile italiano
 * (es. 1234.5 -> "1.234,50 €").
 */
export function formatEuro(value: number): string {
  return `${value.toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}
