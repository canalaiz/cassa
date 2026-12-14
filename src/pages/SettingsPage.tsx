import { useCallback, useEffect, useRef, useState } from 'react';
import GoogleLogout from '../components/GoogleLogout';
import { listSpreadsheets, SpreadsheetFile } from '../lib/google-drive';
import { listSheetTabs, SheetTab } from '../lib/google-sheets';
import {
  getActiveSheet,
  setActiveSheet,
  getSheetLock,
  setSheetLock,
  ActiveSheet,
} from '../lib/active-sheet';
import { getMe, getPersone, setMe, setPersone } from '../lib/persone';
import { getCausali, setCausali } from '../lib/causali';
import { useStringList } from '../hooks/useStringList';
import StringListSection from '../components/StringListSection';
import BackupSection from '../components/BackupSection';
import {
  TIPOLOGIE,
  TIPO_CLASS,
  Tipologia,
  getDefaultTipo,
  setDefaultTipo,
} from '../lib/tipologie';

// Lock attivo solo se c'è un foglio completo salvato e il flag è impostato
function isStoredLocked(): boolean {
  const stored = getActiveSheet();
  return Boolean(stored?.spreadsheetId && stored.sheetTitle) && getSheetLock();
}

interface SettingsPageProps {
  accessToken: string;
  expiryDate: Date;
  onBack: () => void;
  onLogout: () => void;
  /** Dopo un import delle impostazioni: la pagina va ricaricata */
  onImported: () => void;
}

export default function SettingsPage({
  accessToken,
  expiryDate,
  onBack,
  onLogout,
  onImported,
}: SettingsPageProps) {
  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetFile[]>([]);
  const [tabs, setTabs] = useState<SheetTab[]>([]);
  const [loadingSpreadsheets, setLoadingSpreadsheets] = useState(false);
  const [loadingTabs, setLoadingTabs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<ActiveSheet | null>(() =>
    getActiveSheet(),
  );
  const [saved, setSaved] = useState(false);
  // Lock persistente (localStorage "cassa.sheet_lock"): governa se
  // chiamare Google per popolare le dropdown, se le dropdown sono
  // disattivate e se il bottone è "Sblocca" o "Imposta".
  const [locked, setLockedState] = useState<boolean>(isStoredLocked);
  const setLocked = (v: boolean) => {
    setLockedState(v);
    setSheetLock(v);
  };
  // Persone e causali: stessa meccanica (hook condiviso + card condivisa)
  const personeList = useStringList(getPersone, setPersone);
  const causaliList = useStringList(getCausali, setCausali);

  const [me, setMeState] = useState<string | null>(() => getMe());

  // Imposta (o toglie) la persona "sono io"
  const toggleMe = (name: string) => {
    const next = me === name ? null : name;
    setMeState(next);
    setMe(next);
  };

  // Rimuove una persona: se era "sono io", sparisce anche il riferimento
  const removePersona = (name: string) => {
    personeList.remove(name);
    if (me === name) {
      setMeState(null);
      setMe(null);
    }
  };

  const [defaultTipo, setDefaultTipoState] = useState<Tipologia | null>(
    () => getDefaultTipo(),
  );

  // Imposta (o toglie) la tipologia di default
  const toggleDefaultTipo = (t: Tipologia) => {
    const next = defaultTipo === t ? null : t;
    setDefaultTipoState(next);
    setDefaultTipo(next);
  };

  const loadTabs = useCallback(
    async (spreadsheetId: string) => {
      setLoadingTabs(true);
      setError(null);
      try {
        setTabs(await listSheetTabs(accessToken, spreadsheetId));
      } catch (e) {
        console.error(e);
        setTabs([]);
        const msg = e instanceof Error ? e.message : 'Errore sconosciuto';
        setError(`Impossibile caricare le tab: ${msg}`);
      } finally {
        setLoadingTabs(false);
      }
    },
    [accessToken],
  );

  const refreshSpreadsheets = useCallback(async () => {
    setLoadingSpreadsheets(true);
    setError(null);
    try {
      setSpreadsheets(await listSpreadsheets(accessToken));
    } catch (e) {
      console.error(e);
      setSpreadsheets([]);
      const msg = e instanceof Error ? e.message : 'Errore sconosciuto';
      setError(
        `Impossibile caricare i fogli di lavoro (${msg}). ` +
          'Verifica che Google Drive API sia abilitata nel progetto e che lo ' +
          'scope drive.readonly sia aggiunto al consenso OAuth.',
      );
    } finally {
      setLoadingSpreadsheets(false);
    }
  }, [accessToken]);

  // Inizializzazione UNA SOLA volta: se il lock è attivo (flag in
  // localStorage) nessuna chiamata per popolare le dropdown; altrimenti
  // si caricano le liste.
  const initRef = useRef(false);
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    if (isStoredLocked()) {
      return;
    }
    const stored = getActiveSheet();
    // Caricamento liste: refreshSpreadsheets imposta subito lo stato di
    // "loading", ed è voluto
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshSpreadsheets();
    if (stored?.spreadsheetId) {
      loadTabs(stored.spreadsheetId);
    }
  }, [refreshSpreadsheets, loadTabs]);

  const handleUnlock = () => {
    setError(null);
    setLocked(false);
    refreshSpreadsheets();
    const id = selection?.spreadsheetId ?? getActiveSheet()?.spreadsheetId;
    if (id) {
      loadTabs(id);
    }
  };

  const handleSpreadsheetChange = (id: string) => {
    const name = spreadsheets.find((s) => s.id === id)?.name;
    setSelection({
      spreadsheetId: id,
      spreadsheetName: name,
      sheetTitle: '',
    });
    if (id) {
      loadTabs(id);
    } else {
      setTabs([]);
    }
  };

  const handleTabChange = (title: string) => {
    setSelection((prev) => (prev ? { ...prev, sheetTitle: title } : prev));
  };

  const canSave = Boolean(
    selection?.spreadsheetId && selection?.sheetTitle,
  );

  const savingRef = useRef(false);
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    // Guardia contro doppi submit (es. doppio tap su mobile)
    if (savingRef.current) return;
    if (!selection?.spreadsheetId || !selection.sheetTitle) return;
    savingRef.current = true;
    setActiveSheet(selection);
    setLocked(true);
    setSaved(true);
    setTimeout(() => {
      savingRef.current = false;
      setSaved(false);
    }, 2000);
  };


  return (
    <div className="container">
      <button onClick={onBack} className="back-btn">
        ← Torna
      </button>

      {error && <p className="error">{error}</p>}

      <section className="settings-section">
        <h2>Account</h2>
        <p className="muted">
          Autenticato ✓ · token valido fino al{' '}
          {expiryDate.toLocaleString('it-IT')}
        </p>
        <GoogleLogout onLogout={onLogout} />
      </section>

      <section className="settings-section">
        <h2>Collegamento</h2>
        <p className="muted">
          Seleziona lo spreadsheet ed il foglio a cui collegarsi.
        </p>

        <div className="field-row">
          <label htmlFor="spreadsheet-select">Spreadsheet</label>
          <div className="select-row">
            <select
              id="spreadsheet-select"
              value={selection?.spreadsheetId ?? ''}
              onChange={(e) => handleSpreadsheetChange(e.target.value)}
              disabled={locked || loadingSpreadsheets}
            >
              <option value="">— seleziona —</option>
              {spreadsheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              {/* Il valore salvato va mostrato anche senza lista caricata */}
              {selection?.spreadsheetId &&
                !spreadsheets.some((s) => s.id === selection.spreadsheetId) && (
                  <option value={selection.spreadsheetId}>
                    {selection.spreadsheetName ?? selection.spreadsheetId}
                  </option>
                )}
            </select>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => refreshSpreadsheets()}
              disabled={locked || loadingSpreadsheets}
              title="Aggiorna lista"
              aria-label="Aggiorna lista"
            >
              ⟳
            </button>
          </div>
          {loadingSpreadsheets && <p className="muted">Caricamento…</p>}
        </div>

        <div className="field-row">
          <label htmlFor="tab-select">Foglio</label>
          <select
            id="tab-select"
            value={selection?.sheetTitle ?? ''}
            onChange={(e) => handleTabChange(e.target.value)}
            disabled={locked || !selection?.spreadsheetId || loadingTabs}
          >
            <option value="">
              {loadingTabs ? 'caricamento…' : '— seleziona —'}
            </option>
            {tabs.map((t) => (
              <option key={t.sheetId} value={t.title}>
                {t.title}
              </option>
            ))}
            {/* Il valore salvato va mostrato anche senza lista caricata */}
            {selection?.sheetTitle &&
              !tabs.some((t) => t.title === selection.sheetTitle) && (
                <option value={selection.sheetTitle}>
                  {selection.sheetTitle}
                </option>
              )}
          </select>
        </div>

        <form onSubmit={handleSave} className="save-row">
          {locked ? (
            <button
              type="button"
              className="danger-btn"
              onClick={handleUnlock}
            >
              Sblocca
            </button>
          ) : (
            <button
              type="submit"
              className="save-btn"
              disabled={!canSave || loadingSpreadsheets || loadingTabs}
            >
              {loadingSpreadsheets || loadingTabs ? 'Carico…' : 'Imposta'}
            </button>
          )}
        </form>
        {saved && <p className="success">Impostato ✓</p>}
      </section>

      <section className="settings-section">
        <h2>Nuova Operazione</h2>

        <div className="field-row">
          <span className="field-label">Default</span>
          <div className="tipo-chips" aria-label="Tipologia di default">
            {TIPOLOGIE.map((t) => (
              <button
                key={t}
                type="button"
                className={
                  'tipo-chip ' +
                  TIPO_CLASS[t] +
                  (defaultTipo === t ? ' active' : '')
                }
                aria-pressed={defaultTipo === t}
                onClick={() => toggleDefaultTipo(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      <StringListSection
        title="Persone"
        description={"Persone per cui registrare entrate e uscite. Con l'icona a sinistra imposti il default per questo dispositivo."}
        emptyText="Nessuna persona aggiunta."
        inputId="persona-input"
        placeholder="Nome"
        maxLength={60}
        items={personeList.items}
        draft={personeList.draft}
        onDraftChange={personeList.setDraft}
        canAdd={personeList.canAdd}
        onAdd={personeList.add}
        onRemove={removePersona}
        renderRowPrefix={(p) => (
          <button
            type="button"
            className={'persona-me' + (me === p ? ' active' : '')}
            onClick={() => toggleMe(p)}
            title={me === p ? 'Rimuovi "sono io"' : 'Imposta come "sono io"'}
            aria-label={
              me === p
                ? `Rimuovi "sono io" da ${p}`
                : `Imposta ${p} come "sono io"`
            }
            aria-pressed={me === p}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </button>
        )}
      />

      <StringListSection
        title="Causali"
        description="Testi ricorrenti: nella pagina di nuovo movimento vengono proposti come chip per inserimento rapido."
        emptyText="Nessuna causale aggiunta."
        inputId="causale-input"
        placeholder="Causale"
        items={causaliList.items}
        draft={causaliList.draft}
        onDraftChange={causaliList.setDraft}
        canAdd={causaliList.canAdd}
        onAdd={causaliList.add}
        onRemove={causaliList.remove}
      />

      <BackupSection onImported={onImported} />
    </div>
  );
}
