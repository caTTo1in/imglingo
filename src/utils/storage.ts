import { DEFAULT_SETTINGS, type TranslationSettings } from '../core/types';

const STORAGE_KEY = 'imglingo_settings_v1';

export async function loadSettings(): Promise<TranslationSettings> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const saved = result[STORAGE_KEY] as Partial<TranslationSettings> | undefined;
    return { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(
  patch: Partial<TranslationSettings>,
): Promise<TranslationSettings> {
  const current = await loadSettings();
  const next: TranslationSettings = { ...current, ...patch };
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  return next;
}

export function onSettingsChanged(
  callback: (next: TranslationSettings) => void,
): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ) => {
    if (areaName !== 'local' || !changes[STORAGE_KEY]) return;
    const raw = changes[STORAGE_KEY].newValue as Partial<TranslationSettings> | undefined;
    callback({ ...DEFAULT_SETTINGS, ...(raw ?? {}) });
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
