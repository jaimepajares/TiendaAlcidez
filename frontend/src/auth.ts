const KEY = 'ta.usuarioId';

export function getUsuarioId(): string | null {
  return localStorage.getItem(KEY);
}

export function setUsuarioId(id: string): void {
  localStorage.setItem(KEY, id);
}

export function clearUsuarioId(): void {
  localStorage.removeItem(KEY);
}

export const DEMO_USUARIO_ID = '00000000-0000-4000-8000-000000000001';
