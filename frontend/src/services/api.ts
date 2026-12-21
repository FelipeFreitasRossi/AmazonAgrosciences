/**
 * Cliente HTTP central da aplicação. Todos os serviços passam por aqui:
 * ele envia o token da sessão e avisa o AuthContext quando a sessão expira (401).
 */

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/+$/, '');
// Folga para a hospedagem gratuita, que pode levar alguns segundos para responder
const DEFAULT_TIMEOUT_MS = 30_000;

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Chamado pelo AuthContext ao entrar/sair. */
export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Função chamada quando o servidor recusa a sessão (expirada ou inválida). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function extractMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object' || !('detail' in data)) return null;
  const { detail, errors } = data as { detail: unknown; errors?: { msg?: string; loc?: unknown[] }[] };

  // Erros de validação (422): mostra o primeiro motivo de forma legível
  const first = Array.isArray(errors) ? errors[0] : undefined;
  if (first?.msg) {
    const field = Array.isArray(first.loc) ? first.loc.filter((part) => part !== 'body').join('.') : '';
    const message = first.msg.replace(/^Value error, /, '');
    return field ? `${field}: ${message}` : message;
  }
  return typeof detail === 'string' ? detail : null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = DEFAULT_TIMEOUT_MS, headers, signal, ...rest } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  signal?.addEventListener('abort', () => controller.abort(), { once: true });

  const finalHeaders = new Headers(headers);
  finalHeaders.set('Accept', 'application/json');
  if (body !== undefined) finalHeaders.set('Content-Type', 'application/json');
  if (authToken) finalHeaders.set('Authorization', `Bearer ${authToken}`);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    const data = text ? parseJson(text) : null;

    if (response.status === 401 && authToken) onUnauthorized?.();
    if (!response.ok) {
      throw new ApiError(extractMessage(data) ?? `Erro ${response.status} ao acessar a API.`, response.status, data);
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal?.aborted) throw error; // cancelado por quem chamou (ex.: componente desmontado)
    if (controller.signal.aborted) {
      throw new ApiError('O servidor demorou demais para responder.', 0);
    }
    throw new ApiError('Não foi possível conectar ao servidor.', 0);
  } finally {
    clearTimeout(timer);
  }
}

/** Baixa um arquivo (ex.: planilha Excel) usando a sessão atual. */
async function download(path: string, fallbackName: string): Promise<void> {
  const headers = new Headers();
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers });
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor.', 0);
  }
  if (response.status === 401 && authToken) onUnauthorized?.();
  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(extractMessage(text ? parseJson(text) : null) ?? 'Não foi possível gerar o arquivo.', response.status);
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const api = {
  download,
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: 'DELETE' }),
};
