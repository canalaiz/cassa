import { isStringArray, loadJSON, saveJSON } from './storage';

const CAUSALI_KEY = 'cassa.causali';

/**
 * Lista delle causali ricorrenti (Impostazioni → Causali).
 * Nella pagina di nuovo movimento vengono proposte come chip:
 * toccandole il testo viene inserito nel campo causale.
 * Alla lettura vengono scartate le voci vuote/spazi.
 */
export function getCausali(): string[] {
  return loadJSON<string[]>(CAUSALI_KEY, [], isStringArray).filter(
    (c) => c.trim().length > 0,
  );
}

export function setCausali(list: string[]): void {
  saveJSON(CAUSALI_KEY, list);
}
