import { loadString, saveString } from './storage';

/**
 * Valori della colonna "tipologia operazione" (colonna B) del foglio Results.
 *
 * NB: la tipologia determina anche il verso del movimento (soldi usciti /
 * entrati). La mappatura arriverà in un secondo step.
 */
export const TIPO = {
  PRELIEVO: 'Prelievo',
  VERSAMENTO: 'Versamento',
  SPESA_PROPRI_SOLDI: 'Spesa propri soldi',
  SPESA_SOLDI_CASSA: 'Spesa soldi cassa',
  /** Spesa conteggiata a parte: non entra in nessun calcolo di cassa */
  EXTRA: 'Extra',
} as const;

export type Tipologia = (typeof TIPO)[keyof typeof TIPO];

/** Tutte le tipologie, nell'ordine in cui compaiono nell'interfaccia */
export const TIPOLOGIE = [
  TIPO.PRELIEVO,
  TIPO.VERSAMENTO,
  TIPO.SPESA_PROPRI_SOLDI,
  TIPO.SPESA_SOLDI_CASSA,
  TIPO.EXTRA,
] as const satisfies readonly Tipologia[];

/**
 * Classe colore per tipologia (vedi index.css).
 * Le due "Spesa" condividono l'ocra (entrambe sono uscite).
 */
export const TIPO_CLASS: Record<Tipologia, string> = {
  [TIPO.PRELIEVO]: 'tipo-prelievo',
  [TIPO.VERSAMENTO]: 'tipo-versamento',
  [TIPO.SPESA_PROPRI_SOLDI]: 'tipo-spesa',
  [TIPO.SPESA_SOLDI_CASSA]: 'tipo-spesa',
  [TIPO.EXTRA]: 'tipo-extra',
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
