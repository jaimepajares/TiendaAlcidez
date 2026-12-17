import { getUsuarioId } from './auth';

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const usuarioId = getUsuarioId();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) headers.set('Content-Type', 'application/json');
  if (usuarioId) headers.set('x-usuario-id', usuarioId);

  const res = await fetch(`/api${path}`, { ...options, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const mensaje = (data && (data.mensaje || data.error)) || `Error HTTP ${res.status}`;
    throw new ApiError(res.status, mensaje, data);
  }
  return data as T;
}
