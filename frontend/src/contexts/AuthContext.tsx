import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, setAuthToken, setUnauthorizedHandler } from '@/services/api.ts';
import { authService } from '@/services/authService.ts';
import type { User } from '@/types/inventory.ts';

const STORAGE_KEY = 'amazon-agro:sessao';

interface AuthApi {
  user: User | null;
  isAdmin: boolean;
  /** true enquanto confere a sessão salva ao abrir o sistema */
  checking: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: (reason?: string) => void;
  /** Mensagem mostrada na tela de login (ex.: sessão expirada) */
  notice: string | null;
}

const AuthContext = createContext<AuthApi | null>(null);

function readToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string | null) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* sem armazenamento: a sessão vale só enquanto a aba estiver aberta */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(() => Boolean(readToken()));
  const [notice, setNotice] = useState<string | null>(null);

  const logout = useCallback((reason?: string) => {
    saveToken(null);
    setAuthToken(null);
    setUser(null);
    setNotice(reason ?? null);
  }, []);

  // Sessão expirada em qualquer chamada: volta para o login
  useEffect(() => {
    setUnauthorizedHandler(() => logout('Sua sessão expirou. Entre novamente.'));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Ao abrir o sistema, confere se a sessão salva ainda vale
  useEffect(() => {
    const token = readToken();
    if (!token) return;
    setAuthToken(token);
    const controller = new AbortController();
    authService
      .me(controller.signal)
      .then((me) => setUser(me))
      .catch((err) => {
        if (controller.signal.aborted) return;
        // 401 já foi tratado pelo cliente da API (mensagem de sessão expirada)
        if (err instanceof ApiError && err.status === 401) return;
        logout(
          err instanceof ApiError && err.status === 0
            ? 'Não foi possível falar com o servidor. Tente entrar de novo em instantes.'
            : undefined,
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    return () => controller.abort();
  }, [logout]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await authService.login(email, password);
    saveToken(result.access_token);
    setAuthToken(result.access_token);
    setNotice(null);
    setUser(result.user);
  }, []);

  const api = useMemo<AuthApi>(
    () => ({ user, isAdmin: user?.role === 'admin', checking, login, logout, notice }),
    [user, checking, login, logout, notice],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthApi {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return context;
}
