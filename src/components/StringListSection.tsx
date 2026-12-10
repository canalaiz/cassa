import { FormEvent, ReactNode } from 'react';

interface StringListSectionProps {
  title: string;
  description: string;
  emptyText: string;
  inputId: string;
  placeholder: string;
  maxLength?: number;
  items: string[];
  draft: string;
  onDraftChange: (v: string) => void;
  canAdd: boolean;
  onAdd: (e: FormEvent) => void;
  onRemove: (item: string) => void;
  /** Contenuto extra prima del nome in ogni riga (es. bottone "sono io") */
  renderRowPrefix?: (item: string) => ReactNode;
}

/**
 * Card generica "lista di stringhe" per le impostazioni: titolo,
 * descrizione, form input+Aggiungi e lista con × di rimozione.
 */
export default function StringListSection({
  title,
  description,
  emptyText,
  inputId,
  placeholder,
  maxLength = 120,
  items,
  draft,
  onDraftChange,
  canAdd,
  onAdd,
  onRemove,
  renderRowPrefix,
}: StringListSectionProps) {
  return (
    <section className="settings-section">
      <h2>{title}</h2>
      <p className="muted">{description}</p>

      <form className="persone-add" onSubmit={onAdd}>
        <input
          id={inputId}
          type="text"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
        />
        <button type="submit" className="save-btn" disabled={!canAdd}>
          Aggiungi
        </button>
      </form>

      {items.length === 0 ? (
        <p className="muted persone-empty">{emptyText}</p>
      ) : (
        <ul className="persone-list">
          {items.map((item) => (
            <li key={item}>
              {renderRowPrefix?.(item)}
              <span className="persona-name">{item}</span>
              <button
                type="button"
                className="persona-remove"
                onClick={() => onRemove(item)}
                title="Rimuovi"
                aria-label={`Rimuovi ${item}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
