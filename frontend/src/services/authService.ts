import { api } from './api.ts';
import type { AuthConfig, Role, TokenResponse, User } from '@/types/inventory.ts';

// No plano gratuito o servidor pode levar ~1 min para acordar: estas chamadas esperam mais.
const WAKE_UP_TIMEOUT_MS = 90_000;

export const authService = {
  config: () => api.get<AuthConfig>('/auth/config', { timeoutMs: WAKE_UP_TIMEOUT_MS }),
  login: (email: string, password: string) =>
    api.post<TokenResponse>('/auth/login', { email, password }, { timeoutMs: WAKE_UP_TIMEOUT_MS }),
  me: (signal?: AbortSignal) => api.get<User>('/auth/me', { signal, timeoutMs: WAKE_UP_TIMEOUT_MS }),
};

export const userService = {
  list: (signal?: AbortSignal) => api.get<User[]>('/users', { signal }),
  create: (data: { name: string; email: string; role: Role; password: string }) => api.post<User>('/users', data),
  update: (id: string, data: { name?: string; role?: Role; active?: boolean; password?: string }) =>
    api.patch<User>(`/users/${id}`, data),
};

export const reportService = {
  stock: () => api.download('/reports/estoque.xlsx', 'estoque.xlsx'),
  movements: (params: { date_from?: string; date_to?: string; type?: string } = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
    return api.download(`/reports/movimentacoes.xlsx${query ? `?${query}` : ''}`, 'movimentacoes.xlsx');
  },
};
