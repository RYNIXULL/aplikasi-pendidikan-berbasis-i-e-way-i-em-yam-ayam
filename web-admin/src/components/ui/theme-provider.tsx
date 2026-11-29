'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';

export type Theme = 'light' | 'dark';

export interface ThemeTransitionOrigin {
  x?: number;
  y?: number;
  iconElement?: HTMLElement | null;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

interface ThemeContextValue {
  theme: Theme;
  mounted: boolean;
  toggleTheme: (origin?: ThemeTransitionOrigin) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDocument(mode: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');
  const [mounted, setMounted] = useState(false);

  const themeRef = useRef<Theme>('light');
  const transitionIdRef = useRef(0);
  const fallbackTimerRef = useRef<number | null>(null);
  const activeAnimationRef = useRef<Animation | null>(null);
  const activeIconElRef = useRef<HTMLElement | null>(null);

  const clearIconTransition = useCallback(() => {
    if (activeIconElRef.current) {
      activeIconElRef.current.style.viewTransitionName = '';
      activeIconElRef.current = null;
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem('eduforge_theme') as Theme | null;
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initial: Theme = saved === 'dark' || saved === 'light' ? saved : prefersDark ? 'dark' : 'light';
      themeRef.current = initial;
      setTheme(initial);
      applyThemeToDocument(initial);
    } catch {
      themeRef.current = 'light';
      applyThemeToDocument('light');
    }
  }, []);

  const toggleTheme = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      const next: Theme = themeRef.current === 'dark' ? 'light' : 'dark';
      themeRef.current = next;
      const currentId = ++transitionIdRef.current;

      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      if (activeAnimationRef.current) {
        activeAnimationRef.current.cancel();
        activeAnimationRef.current = null;
      }
      clearIconTransition();

      const persist = (mode: Theme) => {
        try {
          localStorage.setItem('eduforge_theme', mode);
        } catch {
          // ignore
        }
      };

      const root = document.documentElement;
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const docWithVT = document as DocumentWithViewTransition;

      if (!prefersReducedMotion && typeof docWithVT.startViewTransition === 'function') {
        root.classList.remove('theme-transitioning');
        root.classList.add('theme-view-transition');

        const iconEl = origin?.iconElement;
        if (iconEl && iconEl.isConnected) {
          iconEl.style.viewTransitionName = 'theme-toggle-icon';
          activeIconElRef.current = iconEl;
        }

        const x =
          typeof origin?.x === 'number' && Number.isFinite(origin.x)
            ? origin.x
            : window.innerWidth / 2;
        const y =
          typeof origin?.y === 'number' && Number.isFinite(origin.y)
            ? origin.y
            : window.innerHeight / 2;
        const endRadius =
          Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 2;

        try {
          const transition = docWithVT.startViewTransition(() => {
            flushSync(() => setTheme(next));
            applyThemeToDocument(next);
            persist(next);
          });

          transition.ready
            .then(() => {
              if (transitionIdRef.current !== currentId) return;
              activeAnimationRef.current = root.animate(
                {
                  clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`,
                  ],
                },
                {
                  duration: 560,
                  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  fill: 'both',
                  pseudoElement: '::view-transition-new(root)',
                },
              );
            })
            .catch(() => {});

          transition.finished
            .catch(() => {})
            .finally(() => {
              if (transitionIdRef.current === currentId) {
                activeAnimationRef.current?.cancel();
                activeAnimationRef.current = null;
                clearIconTransition();
                root.classList.remove('theme-view-transition');
              }
            });
          return;
        } catch {
          clearIconTransition();
          root.classList.remove('theme-view-transition');
        }
      }

      if (!prefersReducedMotion) {
        root.classList.add('theme-transitioning');
        fallbackTimerRef.current = window.setTimeout(() => {
          if (transitionIdRef.current === currentId) {
            root.classList.remove('theme-transitioning');
            fallbackTimerRef.current = null;
          }
        }, 520);
      }

      setTheme(next);
      applyThemeToDocument(next);
      persist(next);
    },
    [clearIconTransition],
  );

  return (
    <ThemeContext.Provider value={{ theme, mounted, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

export function ThemeToggleButton() {
  const { theme, mounted, toggleTheme } = useTheme();
  const iconRef = useRef<HTMLSpanElement>(null);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    toggleTheme({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      iconElement: iconRef.current,
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Ubah mode tema"
      className="clay-btn-secondary flex h-10 w-10 items-center justify-center !rounded-2xl p-0 text-slate-700 dark:text-sky-300"
    >
      <span ref={iconRef} className="inline-flex items-center justify-center">
        {mounted && theme === 'dark' ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-sky-600 dark:text-sky-300" />
        )}
      </span>
    </button>
  );
}
