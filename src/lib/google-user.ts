export interface GoogleProfile {
  given_name?: string;
  family_name?: string;
  name?: string;
  email?: string;
}

/**
 * Recupera il profilo dell'utente autenticato dall'access token.
 * GET https://www.googleapis.com/oauth2/v3/userinfo
 */
export async function fetchGoogleProfile(
  accessToken: string,
): Promise<GoogleProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Impossibile caricare il profilo (${res.status})`);
  }
  return res.json();
}
