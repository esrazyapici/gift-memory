import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { authService } from '@/data/auth-service';
import { createRepositories, type Repositories } from '@/data/repositories';
import type { Session } from '@/data/types';

type SessionContextValue = {
  session: Session | null;
  isLoading: boolean;
  repos: Repositories | null;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authService
      .getSession()
      .then((s) => active && setSession(s))
      .finally(() => active && setIsLoading(false));
    const unsubscribe = authService.onChange((s) => setSession(s));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const repos = useMemo(() => (session ? createRepositories(session) : null), [session]);

  // Hatırlatmalar kullanıcının yerel saatine göre gönderildiği için saat dilimini güncel tut.
  useEffect(() => {
    if (!repos) return;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezone) repos.notifications.syncTimezone(timezone).catch(() => {});
  }, [repos]);

  const value = useMemo<SessionContextValue>(() => ({ session, isLoading, repos }), [session, isLoading, repos]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside SessionProvider');
  return context;
}

/** Oturum açık ekranlarda kullanılır; oturum yoksa hata fırlatır. */
export function useAuthedSession() {
  const { session, repos } = useSession();
  if (!session || !repos) throw new Error('No active session');
  return { session, ...repos };
}
