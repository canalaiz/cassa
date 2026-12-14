/**
 * Valutazione locale della query di estrazione mensile del foglio "Results".
 *
 * Equivalente QUERY di riferimento (eseguita nel foglio):
 *   =QUERY(Results!A:F, "SELECT D,E,C,B,F WHERE YEAR(D)=<anno> AND MONTH(D)=<mese> ORDER BY D")
 *
 * Layout colonne del foglio (A-F):
 *   A: timestamp inserimento   B: tipologia operazione   C: importo
 *   D: data operazione         E: persona                F: causale
 *
 * I valori arrivano "grezzi" (valueRenderOption=UNFORMATTED_VALUE):
 * le date come serial Sheets (giorni dal 1899-12-30), i numeri come numeri.
 */

import { TIPO, Tipologia } from './tipologie';

export type Cell = string | number;

export const COL_TIMESTAMP = 0; // A
export const COL_TYPE = 1; // B
export const COL_AMOUNT = 2; // C
export const COL_DATE = 3; // D
export const COL_PERSON = 4; // E
export const COL_REASON = 5; // F

/** Ordine delle colonne nell'output: D, E, C, B, F */
const SELECT_ORDER = [COL_DATE, COL_PERSON, COL_AMOUNT, COL_TYPE, COL_REASON];

export interface ExtractParams {
  year: number;
  /** 1 = gennaio … 12 = dicembre */
  month: number;
}

export interface ExtractResult {
  /** Intestazioni dell'output (nell'ordine del SELECT) */
  headers: string[];
  /** Righe dell'output (date già formattate YYYY-MM-DD) */
  rows: string[][];
  /** Riga del foglio (1-based) di ciascuna riga di `rows`, stesso ordine */
  sheetRows: number[];
  /** Righe dati totali lette dal foglio (esclusa l'header) */
  total: number;
  /** Righe saltate per data operazione assente/non valida */
  skipped: number;
}

/**
 * Dati di un movimento pronti per la modifica: la riga del foglio
 * (1-based) da cui partire + i suoi valori.
 */
export interface EditableMovement {
  row: number;
  tipo: string;
  importo: string;
  /** YYYY-MM-DD */
  data: string;
  persona: string;
  causale: string;
}

/**
 * Converte un serial date di Sheets (giorni dal 1899-12-30) in una Date UTC.
 */
export function serialToDate(serial: number): Date {
  return new Date(Math.round((serial - 25569) * 86400 * 1000));
}

function toSerial(value: Cell | undefined): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * Filtra le righe del foglio per anno/mese della colonna D (data operazione),
 * riordina le colonne come D,E,C,B,F e ordina per data crescente (ORDER BY D).
 */
export function extractByMonth(
  rawRows: Cell[][],
  { year, month }: ExtractParams,
): ExtractResult {
  if (rawRows.length === 0) {
    return { headers: [], rows: [], sheetRows: [], total: 0, skipped: 0 };
  }

  const headerRow = rawRows[0];
  const headers = SELECT_ORDER.map((i) =>
    headerRow[i] !== undefined && headerRow[i] !== ''
      ? String(headerRow[i])
      : `Col${i + 1}`,
  );
  const dataRows = rawRows.slice(1);

  const matched: { serial: number; sheetRow: number; row: string[] }[] = [];
  let skipped = 0;

  // Header = riga 1 del foglio: dataRows[i] è la riga i + 2
  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    const serial = toSerial(row[COL_DATE]);
    if (serial === null) {
      // Riga non vuota senza data valida in D
      if (row.some((c) => c !== '' && c !== 0)) skipped++;
      continue;
    }
    const date = serialToDate(serial);
    if (date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month) {
      matched.push({
        serial,
        sheetRow: i + 2,
        row: SELECT_ORDER.map((i) =>
          i === COL_DATE
            ? serialToDate(serial).toISOString().slice(0, 10)
            : String(row[i] ?? ''),
        ),
      });
    }
  }

  // ORDER BY D (crescente)
  matched.sort((a, b) => a.serial - b.serial);

  return {
    headers,
    rows: matched.map((m) => m.row),
    sheetRows: matched.map((m) => m.sheetRow),
    total: dataRows.length,
    skipped,
  };
}

/**
 * Totale Inizio: saldo cassa all'inizio del mese (year/month).
 *
 * Formula equivalente nel foglio:
 *   =IFERROR(SUM(FILTER(C:C, D:D < DATE(y,m,1), B="Versamento")))
 *    - IFERROR(SUM(FILTER(C:C, D:D < DATE(y,m,1), B="Prelievo")))
 *    - IFERROR(SUM(FILTER(C:C, D:D < DATE(y,m,1), B="Spesa soldi cassa")))
 *
 * Ovvero: versamenti storici − prelievi storici − spese cassa storiche.
 * (Le "Spesa propri soldi" non toccano la cassa e non contano.)
 */
export function computeTotaleInizio(
  rawRows: Cell[][],
  { year, month }: ExtractParams,
): number {
  // Serial del primo giorno del mese: le righe con data < cutoff contano
  const cutoff = Math.round(Date.UTC(year, month - 1, 1) / 86400000 + 25569);
  let versamenti = 0;
  let prelievi = 0;
  let speseCassa = 0;

  for (const row of rawRows.slice(1)) {
    const serial = toSerial(row[COL_DATE]);
    if (serial === null || serial >= cutoff) continue;
    const tipo = String(row[COL_TYPE] ?? '').trim();
    const importo = toSerial(row[COL_AMOUNT]);
    if (importo === null) continue;
    if (tipo === TIPO.VERSAMENTO) {
      versamenti += importo;
    } else if (tipo === TIPO.PRELIEVO) {
      prelievi += importo;
    } else if (tipo === TIPO.SPESA_SOLDI_CASSA) {
      speseCassa += importo;
    }
  }

  return versamenti - prelievi - speseCassa;
}

/**
 * Totale del mese (year/month): somma degli importi delle righe il cui
 * tipo di operazione è tra quelli indicati.
 *
 * Equivalente a: =SUMIF(tipo, "T1", C:C) + SUMIF(tipo, "T2", C:C)
 * sulle righe del mese.
 */
export function sumMese(
  rawRows: Cell[][],
  { year, month }: ExtractParams,
  tipi: readonly Tipologia[],
): number {
  const start = Math.round(Date.UTC(year, month - 1, 1) / 86400000 + 25569);
  const end = Math.round(Date.UTC(year, month, 1) / 86400000 + 25569);
  let total = 0;

  for (const row of rawRows.slice(1)) {
    const serial = toSerial(row[COL_DATE]);
    if (serial === null || serial < start || serial >= end) continue;
    const tipo = String(row[COL_TYPE] ?? '').trim();
    if (!(tipi as readonly string[]).includes(tipo)) continue;
    const importo = toSerial(row[COL_AMOUNT]);
    if (importo !== null) total += importo;
  }

  return total;
}

/**
 * Versamenti Mese, per persona: flusso netto nella cassa del mese
 * (year/month) per ciascun attore indicato.
 *
 * Per ogni persona la formula equivalente nel foglio è:
 *   =IFERROR(SUM(FILTER(C:C, E:E="P", B:B="Versamento")))
 *    + IFERROR(SUM(FILTER(C:C, E:E="P", B:B="Spesa propri soldi")))
 *    - IFERROR(SUM(FILTER(C:C, E:E="P", B:B="Prelievo")))
 *
 * Il confronto persona è insensibile a maiuscole/minuscole (come in Sheets).
 */
export function flowsMesePerPersone(
  rawRows: Cell[][],
  { year, month }: ExtractParams,
  persone: string[],
): { nome: string; valore: number }[] {
  const start = Math.round(Date.UTC(year, month - 1, 1) / 86400000 + 25569);
  const end = Math.round(Date.UTC(year, month, 1) / 86400000 + 25569);
  const totals = new Map<string, number>();
  for (const p of persone) totals.set(p.toLowerCase(), 0);

  for (const row of rawRows.slice(1)) {
    const serial = toSerial(row[COL_DATE]);
    if (serial === null || serial < start || serial >= end) continue;
    const nome = String(row[COL_PERSON] ?? '').trim().toLowerCase();
    if (!totals.has(nome)) continue;
    const tipo = String(row[COL_TYPE] ?? '').trim();
    const importo = toSerial(row[COL_AMOUNT]);
    if (importo === null) continue;
    if (tipo === TIPO.VERSAMENTO || tipo === TIPO.SPESA_PROPRI_SOLDI) {
      totals.set(nome, totals.get(nome)! + importo);
    } else if (tipo === TIPO.PRELIEVO) {
      totals.set(nome, totals.get(nome)! - importo);
    }
  }

  return persone.map((p) => ({
    nome: p,
    valore: totals.get(p.toLowerCase()) ?? 0,
  }));
}
