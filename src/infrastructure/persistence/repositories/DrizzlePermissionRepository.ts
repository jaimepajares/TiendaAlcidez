import { and, asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { PermissionRepositoryPort } from '../../../application/ports/PermissionRepositoryPort';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

/**
 * Implementación Drizzle de `PermissionRepositoryPort`.
 *
 * La consulta exige `usuario.activo` además del permiso: un usuario dado de
 * baja conserva sus filas de RBAC pero deja de tener permisos efectivos.
 */
export class DrizzlePermissionRepository implements PermissionRepositoryPort {
  constructor(private readonly db: Database) {}

  async userHasPermission(usuarioId: string, codigo: string): Promise<boolean> {
    const rows = await this.db
      .select({ codigo: schema.permiso.codigo })
      .from(schema.usuario)
      .innerJoin(schema.usuarioRol, eq(schema.usuarioRol.usuarioId, schema.usuario.id))
      .innerJoin(schema.rolPermiso, eq(schema.rolPermiso.rolId, schema.usuarioRol.rolId))
      .innerJoin(schema.permiso, eq(schema.permiso.id, schema.rolPermiso.permisoId))
      .where(
        and(
          eq(schema.usuario.id, usuarioId),
          eq(schema.usuario.activo, true),
          eq(schema.permiso.codigo, codigo),
        ),
      )
      .limit(1);

    return rows.length > 0;
  }

  async listPermissionCodesForUser(usuarioId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ codigo: schema.permiso.codigo })
      .from(schema.usuario)
      .innerJoin(schema.usuarioRol, eq(schema.usuarioRol.usuarioId, schema.usuario.id))
      .innerJoin(schema.rolPermiso, eq(schema.rolPermiso.rolId, schema.usuarioRol.rolId))
      .innerJoin(schema.permiso, eq(schema.permiso.id, schema.rolPermiso.permisoId))
      .where(and(eq(schema.usuario.id, usuarioId), eq(schema.usuario.activo, true)))
      .orderBy(asc(schema.permiso.codigo));

    return rows.map((row) => row.codigo);
  }
}
