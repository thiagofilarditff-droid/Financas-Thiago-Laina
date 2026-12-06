import { useState } from 'react';

type Theme = 'dark' | 'light';
const STORAGE_KEY = 'theme';

/** The theme already on <html> (index.html applies the saved one before the first paint). */
function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Private window or blocked storage: the choice just isn't remembered.
  }
}

const Sun = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const Moon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

/** Sidebar button that switches the whole app between the dark and light themes. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" onClick={() => { applyTheme(next); setTheme(next); }}
      className="flex items-center gap-2 rounded-inner border border-line px-3 py-2 text-sm font-semibold text-muted hover:text-fg">
      {next === 'light' ? <Sun /> : <Moon />}
      {next === 'light' ? 'Tema claro' : 'Tema escuro'}
    </button>
  );
}
