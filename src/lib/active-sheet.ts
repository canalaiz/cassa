import { loadJSON, loadString, saveJSON, saveString } from './storage';

const ACTIVE_SHEET_KEY = 'cassa.active_sheet';
const SHEET_LOCK_KEY = 'cassa.sheet_lock';

export interface ActiveSheet {
  spreadsheetId: string;
  spreadsheetName?: string;
  sheetTitle: string;
}

function isActiveSheet(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as ActiveSheet;
  return (
    typeof s.spreadsheetId === 'string' &&
    s.spreadsheetId !== '' &&
    typeof s.sheetTitle === 'string' &&
    s.sheetTitle !== ''
  );
}

export function getActiveSheet(): ActiveSheet | null {
  return loadJSON<ActiveSheet | null>(ACTIVE_SHEET_KEY, null, isActiveSheet);
}

export function setActiveSheet(sheet: ActiveSheet | null): void {
  saveJSON(ACTIVE_SHEET_KEY, sheet);
}

/**
 * Costruisce un range nel formato 'TitoloTab!A1' usato dall'API Sheets.
 */
export function buildRange(sheetTitle: string, cellRange = 'A1'): string {
  return `${sheetTitle}!${cellRange}`;
}

/**
 * Lock del foglio attivo: se presente, la sezione "Google Sheets" delle
 * impostazioni parte bloccata (nessuna chiamata API, dropdown disattivate,
 * bottone "Sblocca"). Impostato da "Imposta", rimosso da "Sblocca".
 */
export function getSheetLock(): boolean {
  return loadString(SHEET_LOCK_KEY) === '1';
}

export function setSheetLock(locked: boolean): void {
  saveString(SHEET_LOCK_KEY, locked ? '1' : null);
}
