import { useCallback, useState } from 'react';

const STORAGE_KEY = 'chaveler-saved-packages';

function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function useSavedPackages() {
  const [savedIds, setSavedIds] = useState<string[]>(loadSavedIds);

  const toggleSave = useCallback((id: string) => {
    setSavedIds((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota or restricted-mode write errors
      }
      return next;
    });
  }, []);

  return { savedIds, toggleSave };
}
