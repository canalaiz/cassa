import { useEffect, useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import GoogleLogin from './components/GoogleLogin';
import Header from './components/Header';
import SettingsPage from './pages/SettingsPage';
import ExtractionPage from './pages/ExtractionPage';
import NewMovementPage from './pages/NewMovementPage';
import { usePWAInstall } from './hooks/usePWAInstall';
import { getActiveSheet } from './lib/active-sheet';
import { EditableMovement } from './lib/extract';
import { fetchGoogleProfile, GoogleProfile } from './lib/google-user';
import { loadJSON, saveJSON } from './lib/storage';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

interface PersistedToken {
  access_token: string;
  expires_at: number; // timestamp assoluto
}

interface UserState {
  access_token: string;
  expires_at: number; // timestamp assoluto
}

type View = 'home' | 'settings' | 'new';

// Ripristina il token salvato, se ancora valido
function loadPersistedUser(): UserState | null {
  const stored = loadJSON<PersistedToken | null>('cassa.auth_token', null, (v) => {
    return typeof v === 'object' && v !== null && 'access_token' in v && 'expires_at' in v;
  });
  if (!stored) return null;
  // Token valido solo se non scaduto
  if (stored.expires_at <= Date.now()) {
    saveJSON('cassa.auth_token', null);
    return null;
  }
  return {
    access_token: stored.access_token,
    expires_at: stored.expires_at,
  };
}

function AppContent() {
  const { canInstall, promptInstall } = usePWAInstall();
  const [user, setUser] = useState<UserState | null>(loadPersistedUser);
  const [view, setViewState] = useState<View>('home');
  // Profilo legato al token con cui è stato caricato: con un altro token
  // (o senza login) non vale più, senza bisogno di azzerarlo a mano
  const [loadedProfile, setLoadedProfile] = useState<{
    token: string;
    profile: GoogleProfile | null;
  } | null>(null);
  const profile =
    user && loadedProfile?.token === user.access_token
      ? loadedProfile.profile
      : null;
  // Movimento da modificare (se impostato, la pagina "nuovo" apre in
  // modalità modifica). Impostato da "Modifica" sulla card, azzerato
  // quando si entra dal "+" di nuovo movimento.
  const [editing, setEditing] = useState<EditableMovement | null>(null);
  // Cambia dopo un import delle impostazioni: rimonta la pagina
  // Impostazioni, che rilegge tutto da localStorage
  const [settingsKey, setSettingsKey] = useState(0);

  // Navigazione = history del browser: ogni cambio di vista spinge un
  // entry, così "Torna" (e il tasto back del telefono) fanno un back
  // reale nella storia di navigazione.
  const navigate = (v: View) => {
    if (v === view) return;
    window.history.pushState({ view: v }, '', `#${v}`);
    setViewState(v);
  };

  const goBack = () => {
    window.history.back();
  };

  // Back/forward: tasto back del telefono o del browser
  useEffect(() => {
    const onPop = () => {
      const st = window.history.state?.view as View | undefined;
      const h = window.location.hash.replace('#', '');
      const valid: View[] = ['home', 'settings', 'new'];
      setViewState(
        valid.includes(st as View) ? (st as View) : valid.includes(h as View) ? (h as View) : 'home',
      );
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Normalizza il primo entry (state + hash) al mount
  useEffect(() => {
    window.history.replaceState({ view: 'home' }, '', '#home');
  }, []);

  // Carica il profilo (per il nome nell'header) al login
  useEffect(() => {
    if (!user) return;
    const token = user.access_token;
    let cancelled = false;
    fetchGoogleProfile(token)
      .then((p) => {
        if (!cancelled) setLoadedProfile({ token, profile: p });
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setLoadedProfile({ token, profile: null });
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const headerTitle = profile?.given_name
    ? `Gestione Cassa - ${profile.given_name}`
    : profile?.name
      ? `Gestione Cassa - ${profile.name.split(' ')[0]}`
      : 'Gestione Cassa';

  if (!GOOGLE_CLIENT_ID) {
    return (
      <div className="container">
        <h1>Gestione Cassa AI</h1>
        <p className="error">
          Manca <code>VITE_GOOGLE_CLIENT_ID</code> nel file <code>.env</code>.
          Copia <code>.env.example</code> → <code>.env</code> e inserisci il
          Client ID ottenuto da Google Cloud Console.
        </p>
      </div>
    );
  }

  const expiryDate = user ? new Date(user.expires_at) : null;
  const activeSheet = getActiveSheet();

  // Senza login la vista effettiva è sempre "home" (schermata di accesso)
  const effView: View = user ? view : 'home';

  return (
    <>
      <Header
        title={headerTitle}
        showSettings={!!user}
        onSettingsClick={() => navigate('settings')}
      />

      {/*
       * Estrazione: resta sempre montata (nascosta nelle altre viste)
       * così la selezione mese/anno non si resetta navigando.
       * Al primo login parte comunque dal mese corrente.
       */}
      {user && activeSheet && (
        <div style={effView === 'home' ? undefined : { display: 'none' }}>
          <ExtractionPage
            accessToken={user.access_token}
            onNewMovement={() => {
              setEditing(null);
              navigate('new');
            }}
            onEdit={(m) => {
              setEditing(m);
              navigate('new');
            }}
            visible={effView === 'home'}
          />
        </div>
      )}

      {effView === 'home' && !user && (
        <div className="container">
          <section className="unauthenticated">
            <p>Accedi per interagire con Google Sheets.</p>
            <GoogleLogin onLogin={(tokenResponse) => {
              const token: UserState = {
                access_token: tokenResponse.access_token,
                expires_at: Date.now() + tokenResponse.expires_in * 1000,
              };
              setUser(token);
              saveJSON('cassa.auth_token', token);
            }} />
            {canInstall && (
              <button
                onClick={promptInstall}
                style={{
                  marginTop: 16,
                  padding: '10px 20px',
                  background: '#4CAF50',
                  color: 'white',
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 14,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  justifyContent: 'center',
                  width: '100%',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
                </svg>
                Installa app
              </button>
            )}
          </section>
        </div>
      )}

      {effView === 'home' && user && !activeSheet && (
        <div className="container">
          <section className="authenticated">
            <p className="token-info">
              Nessun spreadsheet / foglio selezionato.
            </p>
            <div className="save-row center">
              <button
                className="save-btn"
                onClick={() => navigate('settings')}
              >
                Vai a Impostazioni
              </button>
            </div>
          </section>
        </div>
      )}

      {effView === 'settings' && user && expiryDate && (
        <SettingsPage
          key={settingsKey}
          accessToken={user.access_token}
          expiryDate={expiryDate}
          onBack={goBack}
          onLogout={() => {
            setUser(null);
            saveJSON('cassa.auth_token', null);
          }}
          onImported={() => setSettingsKey((k) => k + 1)}
        />
      )}

      {effView === 'new' && user && activeSheet && (
        <NewMovementPage
          accessToken={user.access_token}
          spreadsheetId={activeSheet.spreadsheetId}
          sheetTitle={activeSheet.sheetTitle}
          onBack={goBack}
          edit={editing}
        />
      )}

    </>
  );
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AppContent />
    </GoogleOAuthProvider>
  );
}
