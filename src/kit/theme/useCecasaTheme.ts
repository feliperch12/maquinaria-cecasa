import { useCallback, useEffect, useState } from 'react';

export const CECASA_THEME_STORAGE_KEY = 'cecasa_theme';
export const CECASA_THEME_QUERY_PARAM = 'theme';
export const CECASA_LIGHT_THEME_COLOR = '#003557';
export const CECASA_DARK_THEME_COLOR = '#0B0F19';

export type ThemeMode = 'light' | 'dark';

/**
 * Snippet inline anti-FOUC recomendado para el <head> de index.html en todas las apps CECASA.
 */
export const CECASA_ANTI_FOUC_SCRIPT = `(function(){try{var p=new URLSearchParams(window.location.search);var q=p.get('theme');var m=(q==='dark'||q==='light')?q:localStorage.getItem('cecasa_theme');if(q==='dark'||q==='light'){localStorage.setItem('cecasa_theme',q);p.delete('theme');var s=p.toString();history.replaceState(null,'',window.location.pathname+(s?'?'+s:'')+window.location.hash);}var d=m==='dark';var r=document.documentElement;if(d){r.classList.add('dark');}else{r.classList.remove('dark');}r.style.colorScheme=d?'dark':'light';var meta=document.querySelector('meta[name="theme-color"]');if(meta){meta.setAttribute('content',d?'#0B0F19':'#003557');}}catch(e){}})();`;

export function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

export function resolveInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'light';
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const queryTheme = params.get(CECASA_THEME_QUERY_PARAM);

    if (isThemeMode(queryTheme)) {
      try {
        window.localStorage.setItem(CECASA_THEME_STORAGE_KEY, queryTheme);
      } catch {
        // Ignorar restricciones de escritura en almacenamiento local.
      }

      params.delete(CECASA_THEME_QUERY_PARAM);
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      try {
        window.history.replaceState(null, '', nextUrl);
      } catch {
        // Ignorar restricciones de history en entornos embebidos.
      }

      return queryTheme;
    }

    const stored = window.localStorage.getItem(CECASA_THEME_STORAGE_KEY);
    if (isThemeMode(stored)) {
      return stored;
    }
  } catch {
    // Ignorar restricciones de lectura en almacenamiento local.
  }

  return 'light';
}

export function applyThemeToDocument(mode: ThemeMode): void {
  if (typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.style.colorScheme = mode;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      mode === 'dark' ? CECASA_DARK_THEME_COLOR : CECASA_LIGHT_THEME_COLOR,
    );
  }
}

export function detectActiveTheme(): ThemeMode {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(CECASA_THEME_STORAGE_KEY);
      if (stored === 'dark') {
        return 'dark';
      }
    } catch {
      // Ignorar restricciones de lectura en almacenamiento local.
    }
  }

  return 'light';
}

export function buildAppUrlWithTheme(targetUrl: string, theme?: ThemeMode): string {
  const trimmed = targetUrl.trim();
  if (!trimmed) {
    return targetUrl;
  }

  const resolvedTheme = theme ?? detectActiveTheme();

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    try {
      const parsed = new URL(trimmed, 'https://cecasa.local');
      parsed.searchParams.set(CECASA_THEME_QUERY_PARAM, resolvedTheme);
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return targetUrl;
    }
  }

  try {
    const parsed = new URL(trimmed);
    parsed.searchParams.set(CECASA_THEME_QUERY_PARAM, resolvedTheme);
    return parsed.toString();
  } catch {
    return targetUrl;
  }
}

export interface UseCecasaThemeResult {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

export function useCecasaTheme(): UseCecasaThemeResult {
  const [theme, setThemeState] = useState<ThemeMode>(resolveInitialTheme);

  useEffect(() => {
    applyThemeToDocument(theme);

    try {
      window.localStorage.setItem(CECASA_THEME_STORAGE_KEY, theme);
    } catch {
      // Ignorar restricciones de escritura en almacenamiento local.
    }
  }, [theme]);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  };
}
