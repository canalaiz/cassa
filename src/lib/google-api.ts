/**
 * Helper per chiamare gli endpoint REST di Google con un access token OAuth2
 * (ottenuto dal login frontend). Usa il fetch nativo del browser: niente
 * dipendenze Node, bundle leggero.
 */
export class GoogleApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'GoogleApiError';
  }
}

async function googleFetch<T>(
  accessToken: string,
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...init.headers,
    },
  });

  if (!res.ok) {
    let details: unknown;
    try {
      details = await res.json();
    } catch {
      details = undefined;
    }
    const message =
      (details as { error?: { message?: string } } | undefined)?.error
        ?.message ?? `Errore Google API: HTTP ${res.status}`;
    throw new GoogleApiError(message, res.status, details);
  }

  return (await res.json()) as T;
}

export default googleFetch;
