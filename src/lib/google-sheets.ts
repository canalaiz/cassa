import googleFetch from './google-api';

export interface SheetTab {
  sheetId: number;
  title: string;
}

interface SheetProperties {
  sheetId?: number | null;
  title?: string | null;
}

interface SpreadsheetGetResponse {
  sheets?: { properties?: SheetProperties }[];
}

interface ValuesResponse {
  values?: Cell[][];
}

export type Cell = string | number;

// NB: uso l'host dedicato `sheets.googleapis.com` (base URL ufficiale dell'API)
// invece di `www.googleapis.com/sheets`: su alcune reti il secondo viene
// intercettato con 404 senza header CORS, rompendo le richieste dal browser.
function sheetUrl(spreadsheetId: string, path: string): string {
  return `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}${path}`;
}

/**
 * Elenca le tab (fogli) all'interno di uno spreadsheet.
 */
export async function listSheetTabs(
  accessToken: string,
  spreadsheetId: string,
): Promise<SheetTab[]> {
  const data = await googleFetch<SpreadsheetGetResponse>(
    accessToken,
    sheetUrl(
      spreadsheetId,
      `?fields=${encodeURIComponent('sheets(properties(sheetId,title))')}`,
    ),
  );

  return (data.sheets ?? []).flatMap((s) => {
    const p = s.properties;
    return p && p.sheetId != null && p.title != null
      ? [{ sheetId: p.sheetId, title: p.title }]
      : [];
  });
}

/**
 * Legge tutti i valori di un foglio.
 *
 * Suggerimento: costruisci il range con `buildRange()` da `active-sheet.ts`
 * per puntare direttamente alla tab selezionata in Impostazioni.
 *
 * @param accessToken — token ottenuto dal login Google
 * @param spreadsheetId — ID del foglio (la stringa lunga nell'URL di Sheets)
 * @param range — es. 'Foglio1!A1:D10' oppure 'Foglio1'
 */
export async function readSheet(
  accessToken: string,
  spreadsheetId: string,
  range: string,
): Promise<string[][]> {
  const data = await googleFetch<ValuesResponse>(
    accessToken,
    sheetUrl(spreadsheetId, `/values/${encodeURIComponent(range)}`),
  );
  return (data.values ?? []).map((r) => r.map(String));
}

/**
 * Legge un range con valori NON formattati: le date tornano come serial
 * Sheets (giorni dal 1899-12-30) e i numeri come numeri.
 * Ideale per l'elaborazione locale (vedi `extract.ts`).
 */
export async function readSheetRaw(
  accessToken: string,
  spreadsheetId: string,
  range: string,
): Promise<Cell[][]> {
  const data = await googleFetch<ValuesResponse>(
    accessToken,
    sheetUrl(
      spreadsheetId,
      `/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE`,
    ),
  );
  return data.values ?? [];
}

/**
 * Scrive valori in un foglio.
 *
 * @param accessToken — token ottenuto dal login Google
 * @param spreadsheetId — ID del foglio
 * @param range — es. 'Foglio1!A1' (usa `buildRange()` per usare la tab attiva)
 * @param values — array di righe, ogni riga è un array di celle
 */
export async function writeSheet(
  accessToken: string,
  spreadsheetId: string,
  range: string,
  values: string[][],
) {
  return googleFetch<ValuesResponse>(
    accessToken,
    sheetUrl(spreadsheetId, `/values/${encodeURIComponent(range)}`) +
      '?valueInputOption=USER_ENTERED',
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    },
  );
}

