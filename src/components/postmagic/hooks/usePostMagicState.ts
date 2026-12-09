// Estado persistido no navegador, separado por cliente (mesmo padrão do
// Precifiq Artes, PR #19): cada conta logada usa suas próprias chaves.
// Substitui o useFlowState do Google Flow (Flow.storage não existe aqui).
// Se o navegador não tiver espaço, continua só na memória, sem apagar nada.
import { useState, useEffect, useRef, useCallback } from 'react';

const OWNER_EMAIL = 'dianearts58@gmail.com';

function slugifyEmail(email: string): string {
  return (
    email
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'usuario'
  );
}

export function postMagicStorageKey(key: string, userEmail?: string | null): string {
  const email = (userEmail || '').trim().toLowerCase();
  if (!email || email === OWNER_EMAIL) return `postmagic_${key}`;
  return `postmagic_${slugifyEmail(email)}_${key}`;
}

type Updater<T> = T | ((prev: T) => T);

export function usePostMagicState<T>(
  key: string,
  defaultValue: T,
  isValid: (raw: unknown) => raw is T,
  userEmail?: string | null,
): [T, (value: Updater<T>) => void, boolean] {
  const [state, setState] = useState<T>(defaultValue);
  const [hydrated, setHydrated] = useState(false);
  const hydratedRef = useRef(false);
  const keyRef = useRef(postMagicStorageKey(key, userEmail));
  const pending = useRef<{ value: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    try {
      localStorage.setItem(keyRef.current, JSON.stringify(next.value));
    } catch {
      // Sem espaço no navegador: continua só na memória, sem apagar nada.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    keyRef.current = postMagicStorageKey(key, userEmail);
    hydratedRef.current = false;
    setHydrated(false);
    try {
      const raw = localStorage.getItem(keyRef.current);
      if (raw !== null) {
        try {
          const stored: unknown = JSON.parse(raw);
          if (!cancelled && isValid(stored)) {
            setState(stored);
          }
        } catch {
          // Valor ilegível: mantém o padrão, sem apagar o que está salvo.
        }
      }
    } catch {
      // localStorage indisponível: continua só na memória.
    }
    hydratedRef.current = true;
    setHydrated(true);
    return () => {
      cancelled = true;
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, userEmail, flush]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);

  const setValue = useCallback(
    (value: Updater<T>) => {
      setState((prev) => {
        const next = typeof value === 'function' ? (value as (p: T) => T)(prev) : value;
        if (hydratedRef.current) {
          pending.current = { value: next };
          clearTimeout(timer.current);
          timer.current = setTimeout(flush, 500);
        }
        return next;
      });
    },
    [flush],
  );

  return [state, setValue, hydrated];
}
