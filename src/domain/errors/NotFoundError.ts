/**
 * Error de dominio cuando no existe el recurso solicitado.
 *
 * No conoce HTTP: la capa de interfaz decide el código de respuesta (404).
 */
export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}
