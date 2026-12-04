/**
 * Error de dominio cuando una regla de negocio o de validación falla.
 *
 * No conoce HTTP: la capa de interfaz decide el código de respuesta (400).
 * Se usa para distinguir errores esperables del dominio de fallas técnicas.
 */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
