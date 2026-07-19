export type Theme = 'light' | 'dark';

const KEY = 'helm.theme';

// Read the theme that the inline script in index.html already applied to
// <html> (falling back to storage) so React state starts in sync.
export function getInitialTheme(): Theme {
  const applied = document.documentElement.dataset.theme;
  if (applied === 'dark' || applied === 'light') return applied;
  return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // ignore storage failures (e.g. private mode)
  }
}
