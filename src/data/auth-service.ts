import { kv } from '@/lib/kv';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

import { AppError, type AuthErrorCode, type Session } from './types';

/**
 * Kimlik doğrulama servisi.
 * - Supabase yapılandırılmışsa gerçek hesaplar kullanılır.
 * - Değilse Demo modu: yalnızca yerel profil, şifre SAKLANMAZ ve doğrulanmaz.
 */
export type SignUpResult = { session: Session | null; needsEmailConfirmation: boolean };

export interface AuthService {
  readonly mode: Session['mode'];
  getSession(): Promise<Session | null>;
  onChange(listener: (session: Session | null) => void): () => void;
  signUp(input: { email: string; password: string; displayName: string; language: string }): Promise<SignUpResult>;
  signIn(input: { email: string; password: string }): Promise<Session>;
  signOut(): Promise<void>;
}

function mapSupabaseError(error: { message?: string; status?: number; code?: string } | null): AuthErrorCode {
  if (!error) return 'unknown';
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  if (code === 'invalid_credentials' || msg.includes('invalid login')) return 'invalidCredentials';
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered')) return 'emailTaken';
  if (code === 'email_not_confirmed' || msg.includes('not confirmed')) return 'emailNotConfirmed';
  if (code === 'weak_password' || msg.includes('password should')) return 'weakPassword';
  if (error.status === 429 || code.includes('rate_limit')) return 'rateLimited';
  if (msg.includes('fetch') || msg.includes('network')) return 'network';
  return 'unknown';
}

function createSupabaseAuth(): AuthService {
  const client = supabase!;
  const toSession = (s: { user: { id: string; email?: string; user_metadata?: Record<string, unknown> } } | null): Session | null =>
    s
      ? {
          mode: 'supabase',
          user: {
            id: s.user.id,
            email: s.user.email ?? '',
            displayName: String(s.user.user_metadata?.display_name ?? ''),
          },
        }
      : null;

  return {
    mode: 'supabase',
    async getSession() {
      const { data } = await client.auth.getSession();
      return toSession(data.session);
    },
    onChange(listener) {
      const { data } = client.auth.onAuthStateChange((_event, s) => listener(toSession(s)));
      return () => data.subscription.unsubscribe();
    },
    async signUp({ email, password, displayName, language }) {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName, language, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
        },
      });
      if (error) throw new AppError(mapSupabaseError(error));
      return { session: toSession(data.session), needsEmailConfirmation: !data.session };
    },
    async signIn({ email, password }) {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.session) throw new AppError(mapSupabaseError(error));
      return toSession(data.session)!;
    },
    async signOut() {
      await client.auth.signOut();
    },
  };
}

const DEMO_SESSION_KEY = 'gm.demo.session';
const DEMO_ACCOUNTS_KEY = 'gm.demo.accounts';

type DemoAccount = { id: string; email: string; displayName: string };

function createDemoAuth(): AuthService {
  const listeners = new Set<(s: Session | null) => void>();
  const emit = (s: Session | null) => listeners.forEach((l) => l(s));
  const accounts = () => kv.getJSON<DemoAccount[]>(DEMO_ACCOUNTS_KEY, []);

  const start = (account: DemoAccount): Session => {
    const session: Session = { mode: 'demo', user: account };
    kv.setJSON(DEMO_SESSION_KEY, session);
    emit(session);
    return session;
  };

  return {
    mode: 'demo',
    async getSession() {
      return kv.getJSON<Session | null>(DEMO_SESSION_KEY, null);
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async signUp({ email, displayName }) {
      const normalized = email.trim().toLowerCase();
      const list = accounts();
      if (list.some((a) => a.email === normalized)) throw new AppError('emailTaken');
      const account: DemoAccount = { id: `demo-${Date.now().toString(36)}`, email: normalized, displayName };
      kv.setJSON(DEMO_ACCOUNTS_KEY, [...list, account]);
      return { session: start(account), needsEmailConfirmation: false };
    },
    async signIn({ email }) {
      // Demo modunda şifre saklanmadığı için yalnızca e-posta eşleşmesi aranır.
      const account = accounts().find((a) => a.email === email.trim().toLowerCase());
      if (!account) throw new AppError('invalidCredentials');
      return start(account);
    },
    async signOut() {
      kv.remove(DEMO_SESSION_KEY);
      emit(null);
    },
  };
}

export const authService: AuthService = isSupabaseConfigured ? createSupabaseAuth() : createDemoAuth();
