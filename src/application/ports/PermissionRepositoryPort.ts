/**
 * Resolución de permisos efectivos de un usuario (T3 de
 * `Docs/plan_implementacion.md`).
 *
 * Un permiso es efectivo cuando el usuario está activo y alguno de sus roles
 * lo tiene asignado. La autenticación queda fuera de esta fase (D11): este
 * puerto solo responde por un `usuario_id` ya identificado por la capa que
 * corresponda.
 */
export interface PermissionRepositoryPort {
  /** `true` solo si el usuario existe, está activo y tiene el permiso. */
  userHasPermission(usuarioId: string, codigo: string): Promise<boolean>;

  /** Códigos de permiso efectivos del usuario, sin duplicados y ordenados. */
  listPermissionCodesForUser(usuarioId: string): Promise<string[]>;
}
