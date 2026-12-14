import { useEffect, useState } from 'react';
import { readSheetRaw, writeSheet } from '../lib/google-sheets';
import { formatEuro } from '../lib/format';
import { getMe, getPersone } from '../lib/persone';
import { getCausali } from '../lib/causali';
import {
  TIPOLOGIE,
  TIPO_CLASS,
  Tipologia,
  getDefaultTipo,
} from '../lib/tipologie';
import { EditableMovement } from '../lib/extract';

interface NewMovementPageProps {
  accessToken: string;
  spreadsheetId: string;
  sheetTitle: string;
  onBack: () => void;
  /** Se presente: pagina in modalità modifica (form precaricato) */
  edit?: EditableMovement | null;
}

/** Data di oggi in formato YYYY-MM-DD (orario locale) */
function todayISO(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Data+ora locale in formato ISO (senza fuso): Sheets la riconosce come data */
function nowISO(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(
    d.getHours(),
  )}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export default function NewMovementPage({
  accessToken,
  spreadsheetId,
  sheetTitle,
  onBack,
  edit,
}: NewMovementPageProps) {
  const isEdit = edit != null;
  const [date, setDate] = useState(() => (isEdit ? edit!.data : todayISO()));
  // "Sono io": preselezionato all'apertura della pagina (e solo lì);
  // dopo un salvataggio la persona scelta resta com'era.
  // In modalità edit: la persona del movimento, senza preselezione.
  const [persona, setPersona] = useState<string>(() => {
    if (isEdit) return edit!.persona;
    const me = getMe();
    return me && getPersone().includes(me) ? me : '';
  });
  // Tipologia di default (Impostazioni → Nuovo movimento):
  // preselezionata all'apertura della pagina (e solo lì).
  // In modalità edit: la tipologia del movimento.
  const [tipo, setTipo] = useState<Tipologia | null>(() => {
    if (isEdit) {
      return (TIPOLOGIE as readonly string[]).includes(edit!.tipo)
        ? (edit!.tipo as Tipologia)
        : null;
    }
    return getDefaultTipo();
  });
  const [importo, setImporto] = useState(() =>
    isEdit ? edit!.importo : '',
  );
  const [causale, setCausale] = useState(() => (isEdit ? edit!.causale : ''));
  const [nextRow, setNextRow] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const persone = getPersone();
  const causali = getCausali();

  // Causali da Impostazioni: la chip inserisce il suo valore nel campo
  // causale più uno spazio finale (così si può continuare a digitare).
  // Spazio iniziale solo se il campo non è vuoto E non finisce già
  // con uno spazio (evita doppi spazi).
  const insertCausale = (value: string) => {
    setCausale((prev) => {
      if (!prev) return `${value} `;
      const needsSpace = !prev.endsWith(' ');
      return `${prev}${needsSpace ? ' ' : ''}${value} `;
    });
  };

  // Legge il foglio per individuare la prossima riga libera
  // (1-based: header + righe dati già presenti). In modalità edit
  // la riga è già nota: niente lettura.
  useEffect(() => {
    if (isEdit) return;
    let cancelled = false;
    (async () => {
      try {
        const raw = await readSheetRaw(
          accessToken,
          spreadsheetId,
          `${sheetTitle}!A:F`,
        );
        if (cancelled) return;
        setNextRow(raw.length + 1);
      } catch (e) {
        if (cancelled) return;
        setLoadError(e instanceof Error ? e.message : 'Errore sconosciuto');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEdit, accessToken, spreadsheetId, sheetTitle]);

  const importoNum = Number(importo);
  const canSave =
    date !== '' &&
    persona !== '' &&
    tipo !== null &&
    Number.isFinite(importoNum) &&
    importoNum > 0 &&
    (isEdit || nextRow !== null) &&
    !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || tipo === null) return;

    const ok = window.confirm(
      [
        isEdit ? 'Confermi la modifica?' : 'Confermi il movimento?',
        '',
        `${date} · ${persona}`,
        `${tipo} · ${formatEuro(importoNum)}`,
        causale ? `Causale: ${causale}` : 'Senza causale',
      ].join('\n'),
    );
    if (!ok) return;

    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      if (isEdit) {
        // Modifica: scrive solo B:F — non tocca la colonna A
        // (timestamp di registrazione originale)
        await writeSheet(
          accessToken,
          spreadsheetId,
          `${sheetTitle}!B${edit.row}:F${edit.row}`,
          [[tipo, String(importoNum), date, persona, causale]],
        );
        // Torna all'elenco: si ricarica da solo e mostra la riga aggiornata
        onBack();
        return;
      }
      if (nextRow === null) return;
      // Righe del foglio: A=timestamp inserimento, B=tipologia, C=importo,
      // D=data operazione, E=persona, F=causale
      const row = [nowISO(), tipo, String(importoNum), date, persona, causale];
      await writeSheet(
        accessToken,
        spreadsheetId,
        `${sheetTitle}!A${nextRow}:F${nextRow}`,
        [row],
      );
      setSavedMsg(`Movimento registrato in riga ${nextRow} ✓`);
      setNextRow(nextRow + 1);
      // persona e data restano com'ero: inserimenti consecutivi più rapidi
      setTipo(null);
      setImporto('');
      setCausale('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore sconosciuto');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container">
      <button onClick={onBack} className="back-btn">
        ← Torna
      </button>

      <form onSubmit={handleSubmit} className="movement-form">
        <div className="field-row">
          <label htmlFor="mov-date">Data operazione</label>
          <input
            id="mov-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        <div className="field-row">
          <label htmlFor="mov-persona">Persona</label>
          <select
            id="mov-persona"
            value={persona}
            onChange={(e) => setPersona(e.target.value)}
          >
            <option value="">— seleziona —</option>
            {persone.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {persone.length === 0 && (
            <p className="muted">
              Aggiungi i nomi in Impostazioni → Persone.
            </p>
          )}
        </div>

        <div className="field-row">
          <span className="field-label">Tipologia</span>
          <div className="tipo-chips" aria-label="Tipologia operazione">
            {TIPOLOGIE.map((t) => (
              <button
                key={t}
                type="button"
                className={
                  'tipo-chip ' +
                  TIPO_CLASS[t] +
                  (tipo === t ? ' active' : '')
                }
                aria-pressed={tipo === t}
                onClick={() => setTipo(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="field-row">
          <label htmlFor="mov-importo">Importo (€)</label>
          <input
            id="mov-importo"
            type="text"
            inputMode="decimal"
            value={importo}
            onChange={(e) => setImporto(e.target.value)}
            placeholder="0,00"
          />
        </div>

        <div className="field-row">
          <label htmlFor="mov-causale">
            Causale <span className="muted">(facoltativa)</span>
          </label>
          {causali.length > 0 && (
            <div className="causale-chips" aria-label="Causali suggerite">
              {causali.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="causale-chip"
                  onClick={() => insertCausale(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          <input
            id="mov-causale"
            type="text"
            value={causale}
            onChange={(e) => setCausale(e.target.value)}
            maxLength={200}
            placeholder="Es. Spesa SPMKT."
          />
        </div>

        {loadError && (
          <p className="error">
            Impossibile preparare il salvataggio: {loadError}
          </p>
        )}
        {error && <p className="error">{error}</p>}
        {savedMsg && <p className="success">{savedMsg}</p>}

        <div className="save-row">
          <button type="submit" className="save-btn" disabled={!canSave}>
            {saving
              ? isEdit
                ? 'Salvataggio…'
                : 'Registrazione…'
              : isEdit
                ? 'Salva modifiche'
                : 'Registra movimento'}
          </button>
        </div>
      </form>
    </div>
  );
}
