import {
  ActiveSheet,
  getActiveSheet,
  getSheetLock,
  setActiveSheet,
  setSheetLock,
} from './active-sheet';
import { getCausali, setCausali } from './causali';
import { getMe, getPersone, setMe, setPersone } from './persone';
import { isStringArray } from './storage';
import {
  TIPOLOGIE,
  Tipologia,
  getDefaultTipo,
  setDefaultTipo,
} from './tipologie';

/**
 * Backup delle impostazioni del dispositivo (localStorage) in un file JSON,
 * per spostarle su un altro dispositivo o una nuova installazione.
 * Il token di login NON viene esportato: scade dopo un'ora e non deve
 * finire in un file che circola.
 */

const APP_ID = 'cassa';
const FORMAT_VERSION = 1;

export interface Settings {
  activeSheet: ActiveSheet | null;
  sheetLock: boolean;
  persone: string[];
  me: string | null;
  causali: string[];
  defaultTipo: Tipologia | null;
}

interface BackupFile {
  app: typeof APP_ID;
  version: number;
  exportedAt: string;
  settings: Settings;
}

export function collectSettings(): Settings {
  return {
    activeSheet: getActiveSheet(),
    sheetLock: getSheetLock(),
    persone: getPersone(),
    me: getMe(),
    causali: getCausali(),
    defaultTipo: getDefaultTipo(),
  };
}

export function serializeSettings(): string {
  const file: BackupFile = {
    app: APP_ID,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    settings: collectSettings(),
  };
  return JSON.stringify(file, null, 2);
}

/** Nome file con la data di oggi, es. cassa-impostazioni-2026-12-10 */
export function backupBaseName(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `cassa-impostazioni-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseActiveSheet(v: unknown): ActiveSheet | null {
  if (v === null || v === undefined) return null;
  if (
    !isObject(v) ||
    typeof v.spreadsheetId !== 'string' ||
    v.spreadsheetId === '' ||
    typeof v.sheetTitle !== 'string' ||
    v.sheetTitle === '' ||
    (v.spreadsheetName !== undefined && typeof v.spreadsheetName !== 'string')
  ) {
    throw new Error('foglio collegato non valido');
  }
  return {
    spreadsheetId: v.spreadsheetId,
    spreadsheetName: v.spreadsheetName as string | undefined,
    sheetTitle: v.sheetTitle,
  };
}

function parseStringList(v: unknown, label: string): string[] {
  if (v === undefined) return [];
  if (!isStringArray(v)) throw new Error(`${label} non valide`);
  // Stesse regole dell'editor: trim, niente vuoti, niente duplicati
  // (case-insensitive), ordine originale
  const out: string[] = [];
  for (const raw of v) {
    const s = raw.trim();
    if (s && !out.some((o) => o.toLowerCase() === s.toLowerCase())) {
      out.push(s);
    }
  }
  return out;
}

/**
 * Legge e valida il contenuto di un file di backup. Lancia un Error con
 * un messaggio leggibile se il file non è un backup valido di Cassa.
 * Tutto o niente: un campo presente ma non valido fa fallire l'intero
 * import e le impostazioni correnti restano intatte. I campi assenti
 * valgono "vuoto"; spazi e doppioni nelle liste vengono ripuliti.
 */
export function parseBackup(text: string): Settings {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('il file non è un JSON valido');
  }
  if (!isObject(data) || data.app !== APP_ID || !isObject(data.settings)) {
    throw new Error('il file non è un backup delle impostazioni di Cassa');
  }
  if (!Number.isInteger(data.version) || (data.version as number) < 1) {
    throw new Error('versione del backup non valida');
  }
  if ((data.version as number) > FORMAT_VERSION) {
    throw new Error(
      'il backup è stato creato da una versione più recente dell\'app',
    );
  }

  const s = data.settings;
  const activeSheet = parseActiveSheet(s.activeSheet);
  const persone = parseStringList(s.persone, 'persone');
  const causali = parseStringList(s.causali, 'causali');

  let me: string | null = null;
  if (s.me !== undefined && s.me !== null) {
    // "sono io" deve essere una delle persone
    if (typeof s.me !== 'string' || !persone.includes(s.me.trim())) {
      throw new Error('"sono io" non è tra le persone');
    }
    me = s.me.trim();
  }

  if (s.sheetLock !== undefined && typeof s.sheetLock !== 'boolean') {
    throw new Error('blocco del foglio non valido');
  }

  let defaultTipo: Tipologia | null = null;
  if (s.defaultTipo !== undefined && s.defaultTipo !== null) {
    if (!(TIPOLOGIE as readonly unknown[]).includes(s.defaultTipo)) {
      throw new Error('tipologia di default non valida');
    }
    defaultTipo = s.defaultTipo as Tipologia;
  }

  return {
    activeSheet,
    // Il blocco ha senso solo con un foglio collegato
    sheetLock: activeSheet !== null && s.sheetLock === true,
    persone,
    me,
    causali,
    defaultTipo,
  };
}

/** Sostituisce le impostazioni correnti con quelle del backup. */
export function applySettings(s: Settings): void {
  setActiveSheet(s.activeSheet);
  setSheetLock(s.sheetLock);
  setPersone(s.persone);
  setMe(s.me);
  setCausali(s.causali);
  setDefaultTipo(s.defaultTipo);
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Lascia al browser il tempo di avviare il download
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Scarica il backup come file .json */
export function downloadBackup(): void {
  const blob = new Blob([serializeSettings()], { type: 'application/json' });
  downloadBlob(blob, `${backupBaseName()}.json`);
}

/**
 * File da passare a navigator.share. Chrome Android non condivide file
 * .json: si usa un .txt con lo stesso contenuto (l'import accetta entrambi).
 */
function shareableBackupFile(): File | null {
  if (typeof navigator.canShare !== 'function') return null;
  const text = serializeSettings();
  const candidates = [
    new File([text], `${backupBaseName()}.json`, { type: 'application/json' }),
    new File([text], `${backupBaseName()}.txt`, { type: 'text/plain' }),
  ];
  return candidates.find((f) => navigator.canShare({ files: [f] })) ?? null;
}

/** true se il dispositivo sa condividere il file di backup */
export function canShareBackup(): boolean {
  try {
    return shareableBackupFile() !== null;
  } catch {
    return false;
  }
}

/**
 * Apre il menu di condivisione del sistema con il file di backup.
 * Restituisce false se l'utente ha annullato.
 */
export async function shareBackup(): Promise<boolean> {
  const file = shareableBackupFile();
  if (!file) throw new Error('condivisione non supportata');
  try {
    await navigator.share({ files: [file], title: 'Impostazioni Cassa' });
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return false;
    throw e;
  }
}
