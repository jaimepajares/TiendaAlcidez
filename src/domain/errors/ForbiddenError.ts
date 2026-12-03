/**
 * Error de dominio cuando un usuario no tiene el permiso requerido.
 *
 * No conoce HTTP: la capa de interfaz decide el código de respuesta (403).
 */
export class ForbiddenError extends Error {
  constructor(
    readonly codigo: string,
    readonly usuarioId: string,
  ) {
    super(`El usuario ${usuarioId} no tiene el permiso ${codigo}`);
    this.name = 'ForbiddenError';
  }
}
