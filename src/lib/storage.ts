/**
 * Accesso "safe" a localStorage: letture/scritture centralizzate qui
 * (try/catch, parsing JSON e validazione in un solo posto). I moduli di
 * dominio (persone, causali, active-sheet, tipologie) si basano su
 * queste primitive.
 */

export function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

/**
 * Legge un valore JSON. Chiave assente, JSON corrotto o validazione
 * fallita → fallback.
 */
export function loadJSON<T>(
  key: string,
  fallback: T,
  validate?: (v: unknown) => boolean,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!validate || validate(parsed)) return parsed as T;
    return fallback;
  } catch {
    return fallback;
  }
}

/** Scrive un valore JSON. null/undefined → rimuove la chiave. */
export function saveJSON(key: string, value: unknown): void {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // localStorage non disponibile: ignora
  }
}

/** Legge una stringa raw (non JSON). Assente → null. */
export function loadString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Scrive una stringa raw. null → rimuove la chiave. */
export function saveString(key: string, value: string | null): void {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // localStorage non disponibile: ignora
  }
}
