import googleFetch from './google-api';

export interface SpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
}

interface DriveFile {
  id?: string | null;
  name?: string | null;
  modifiedTime?: string | null;
}

interface DriveListResponse {
  files?: DriveFile[];
}

/**
 * Elenca i fogli di lavoro Google (Sheets) disponibili all'utente,
 * ordinati per modifica più recente.
 *
 * Richiede lo scope `https://www.googleapis.com/auth/drive.readonly`.
 */
export async function listSpreadsheets(
  accessToken: string,
): Promise<SpreadsheetFile[]> {
  const query = encodeURIComponent(
    "mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false",
  );

  const data = await googleFetch<DriveListResponse>(
    accessToken,
    `https://www.googleapis.com/drive/v3/files?q=${query}` +
      `&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=50`,
  );

  return (data.files ?? []).flatMap((f) =>
    f.id && f.name
      ? [{ id: f.id, name: f.name, modifiedTime: f.modifiedTime ?? undefined }]
      : [],
  );
}
