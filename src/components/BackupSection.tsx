import { ChangeEvent, useRef, useState } from 'react';
import Modal from './Modal';
import {
  Settings,
  applySettings,
  canShareBackup,
  downloadBackup,
  parseBackup,
  shareBackup,
} from '../lib/settings-backup';

interface BackupSectionProps {
  /** Chiamato dopo un import riuscito, per ricaricare le impostazioni */
  onImported: () => void;
}

/**
 * Impostazioni → Backup: esporta le impostazioni del dispositivo in un
 * file JSON (download o condivisione) e le reimporta da file.
 * L'import è tutto o niente: file non valido → nessuna modifica.
 */
export default function BackupSection({ onImported }: BackupSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [canShare] = useState(canShareBackup);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Settings | null>(null);

  const handleShare = async () => {
    setError(null);
    try {
      await shareBackup();
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error ? e.message : 'errore sconosciuto';
      setError(`Condivisione non riuscita: ${msg}`);
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Svuota l'input: così si può riselezionare lo stesso file
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      setPending(parseBackup(await file.text()));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'errore sconosciuto';
      setError(`Import annullato: ${msg}. Nessuna impostazione modificata.`);
    }
  };

  const confirmImport = () => {
    if (!pending) return;
    applySettings(pending);
    setPending(null);
    onImported();
  };

  return (
    <section className="settings-section">
      <h2>Backup impostazioni</h2>
      <p className="muted">
        Salva in un file foglio collegato, persone, causali e default di
        questo dispositivo, per ripristinarli su un'altra installazione.
      </p>

      <div className="backup-actions">
        <button type="button" className="save-btn" onClick={downloadBackup}>
          Esporta
        </button>
        {canShare && (
          <button type="button" className="ghost-btn" onClick={handleShare}>
            Condividi
          </button>
        )}
        <button
          type="button"
          className="ghost-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          Importa…
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          onChange={handleFile}
          hidden
        />
      </div>

      {error && <p className="error">{error}</p>}

      {pending && (
        <Modal title="Importa impostazioni" onClose={() => setPending(null)}>
          <ul className="backup-summary">
            <li>
              <strong>Foglio:</strong>{' '}
              {pending.activeSheet
                ? `${pending.activeSheet.spreadsheetName ?? pending.activeSheet.spreadsheetId} › ${pending.activeSheet.sheetTitle}`
                : 'nessuno'}
            </li>
            <li>
              <strong>Persone:</strong>{' '}
              {pending.persone.length > 0 ? pending.persone.join(', ') : 'nessuna'}
              {pending.me && ` (sono io: ${pending.me})`}
            </li>
            <li>
              <strong>Causali:</strong> {pending.causali.length}
            </li>
            <li>
              <strong>Tipologia di default:</strong>{' '}
              {pending.defaultTipo ?? 'nessuna'}
            </li>
          </ul>
          <p className="muted">
            Le impostazioni attuali di questo dispositivo verranno sostituite.
          </p>
          <div className="backup-actions">
            <button type="button" className="save-btn" onClick={confirmImport}>
              Importa
            </button>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => setPending(null)}
            >
              Annulla
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
