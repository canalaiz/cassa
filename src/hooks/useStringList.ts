import { useState, FormEvent } from 'react';

/**
 * Stato di una lista di stringhe editabile (Impostazioni → Persone /
 * Causali): voci correnti + testo "draft" dell'input, con regole
 * condivise: trim, niente duplicati case-insensitive, ordine di
 * inserimento. `persist` scrive in localStorage.
 */
export function useStringList(
  initial: () => string[],
  persist: (list: string[]) => void,
) {
  const [items, setItems] = useState<string[]>(initial);
  const [draft, setDraft] = useState('');

  const draftTrimmed = draft.trim();
  const canAdd =
    draftTrimmed.length > 0 &&
    !items.some((i) => i.toLowerCase() === draftTrimmed.toLowerCase());

  const add = (e?: FormEvent) => {
    e?.preventDefault();
    if (!canAdd) return;
    const next = [...items, draftTrimmed];
    setItems(next);
    persist(next);
    setDraft('');
  };

  const remove = (item: string) => {
    const next = items.filter((i) => i !== item);
    setItems(next);
    persist(next);
  };

  return { items, draft, setDraft, canAdd, add, remove };
}
