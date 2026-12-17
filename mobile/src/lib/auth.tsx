import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from './api';
import { clearCache } from './cache';
import { forgetPrefetched } from './prefetch';
import { storage } from './storage';

type Status = 'loading' | 'signedOut' | 'signedIn';
type AuthValue = {
  status: Status;
  name: string | null;
  signIn: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);
const TOKEN_KEY = 'jargo-token';
const NAME_KEY = 'jargo-name';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [name, setName] = useState<string | null>(null);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    clearCache();
    forgetPrefetched();
    await storage.remove(TOKEN_KEY);
    setStatus('signedOut');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut();
    });
    Promise.all([storage.get(TOKEN_KEY), storage.get(NAME_KEY)]).then(([token, savedName]) => {
      setName(savedName);
      if (token) {
        setAuthToken(token);
        setStatus('signedIn');
      } else {
        setStatus('signedOut');
      }
    });
  }, [signOut]);

  const signIn = useCallback(async (code: string) => {
    const res = await api<{ token: string; worker: { name: string } }>('/api/worker/login', {
      method: 'POST',
      body: { code },
    });
    // Never show the previous worker's saved screens.
    clearCache();
    forgetPrefetched();
    setAuthToken(res.token);
    await storage.set(TOKEN_KEY, res.token);
    await storage.set(NAME_KEY, res.worker.name);
    setName(res.worker.name);
    setStatus('signedIn');
  }, []);

  const value = useMemo(() => ({ status, name, signIn, signOut }), [status, name, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
