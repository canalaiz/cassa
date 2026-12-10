import { loadString, saveString } from './storage';

/**
 * Valori della colonna "tipologia operazione" (colonna B) del foglio Results.
 *
 * NB: la tipologia determina anche il verso del movimento (soldi usciti /
 * entrati). La mappatura arriverà in un secondo step.
 */
export const TIPOLOGIE = [
  'Prelievo',
  'Versamento',
  'Spesa propri soldi',
  'Spesa soldi cassa',
] as const;

export type Tipologia = (typeof TIPOLOGIE)[number];

/**
 * Classe colore per tipologia (vedi index.css).
 * Le due "Spesa" condividono l'ocra (entrambe sono uscite).
 */
export const TIPO_CLASS: Record<Tipologia, string> = {
  Prelievo: 'tipo-prelievo',
  Versamento: 'tipo-versamento',
  'Spesa propri soldi': 'tipo-spesa',
  'Spesa soldi cassa': 'tipo-spesa',
};

const DEFAULT_TIPO_KEY = 'cassa.default_tipo';

/**
 * Tipologia di default: preselezionata all'apertura della pagina
 * di nuovo movimento.
 */
export function getDefaultTipo(): Tipologia | null {
  const v = loadString(DEFAULT_TIPO_KEY);
  if (typeof v === 'string' && (TIPOLOGIE as readonly string[]).includes(v)) {
    return v as Tipologia;
  }
  return null;
}

export function setDefaultTipo(t: Tipologia | null): void {
  saveString(DEFAULT_TIPO_KEY, t);
}
