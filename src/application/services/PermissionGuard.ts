import { ForbiddenError } from '../../domain/errors/ForbiddenError';
import type { PermissionRepositoryPort } from '../ports/PermissionRepositoryPort';

/**
 * Guard de permisos reutilizable (T3 de `Docs/plan_implementacion.md`).
 *
 * Los casos de uso lo invocan antes de una operación protegida. No sabe de
 * HTTP ni de autenticación: recibe el `usuario_id` ya resuelto por la capa de
 * entrada y delega la consulta en `PermissionRepositoryPort`.
 */
export class PermissionGuard {
  constructor(private readonly permissions: PermissionRepositoryPort) {}

  /** Consulta sin lanzar excepción. */
  async has(usuarioId: string, codigo: string): Promise<boolean> {
    return this.permissions.userHasPermission(usuarioId, codigo);
  }

  /** Lanza `ForbiddenError` si el usuario no tiene el permiso. */
  async assert(usuarioId: string, codigo: string): Promise<void> {
    if (!(await this.has(usuarioId, codigo))) {
      throw new ForbiddenError(codigo, usuarioId);
    }
  }

  /** Exige todos los permisos indicados; falla con el primero faltante. */
  async assertAll(usuarioId: string, codigos: readonly string[]): Promise<void> {
    for (const codigo of codigos) {
      await this.assert(usuarioId, codigo);
    }
  }
}
