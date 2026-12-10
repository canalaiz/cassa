import { isStringArray, loadJSON, loadString, saveJSON, saveString } from './storage';

const PERSONE_KEY = 'cassa.persone';
const ME_KEY = 'cassa.me';

/**
 * Nomi degli attori per cui vengono registrate entrate/uscite.
 * Salvato in localStorage come semplice array di stringhe.
 */
export function getPersone(): string[] {
  return loadJSON<string[]>(PERSONE_KEY, [], isStringArray);
}

export function setPersone(names: string[]): void {
  saveJSON(PERSONE_KEY, names);
}

/**
 * La persona "sono io": viene preselezionata come attore quando si
 * apre la pagina di nuovo movimento.
 */
export function getMe(): string | null {
  const v = loadString(ME_KEY);
  return v !== null && v !== '' ? v : null;
}

export function setMe(name: string | null): void {
  saveString(ME_KEY, name);
}
