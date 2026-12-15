import { createContext, useContext, useEffect, useState } from 'react';

const KEY = 'medai_settings';
const DEFAULTS = {
  theme: 'light',
  ai: { mode: import.meta.env.PROD ? 'proxy' : 'local', provider: 'anthropic', model: '', apiKey: '' },
  live: { url: '', apiKey: '', header: 'Authorization', scheme: 'bearer', interval: 5 },
};

const Ctx = createContext(null);
export const useSettings = () => useContext(Ctx);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULTS, ...s, ai: { ...DEFAULTS.ai, ...s.ai }, live: { ...DEFAULTS.live, ...s.live } };
  } catch {
    return DEFAULTS;
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {}
    document.documentElement.dataset.theme = settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#080e1c' : '#f3f6fb');
  }, [settings]);

  const update = (section, patch) => setSettings((s) => (section === 'theme' ? { ...s, theme: patch } : { ...s, [section]: { ...s[section], ...patch } }));
  return <Ctx.Provider value={{ settings, update }}>{children}</Ctx.Provider>;
}
