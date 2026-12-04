import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as data from './rbac.data';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

/**
 * Siembra permisos, roles y sus asignaciones de forma idempotente.
 *
 * Igual que los catálogos: `ON CONFLICT DO NOTHING` para no pisar ajustes que
 * administración haga sobre los registros sembrados. Todo corre en una
 * transacción para no dejar RBAC a medias.
 */
export async function seedRbac(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.permiso)
      .values([...data.permisos])
      .onConflictDoNothing();

    await tx
      .insert(schema.rol)
      .values(data.roles.map((rol) => ({ nombre: rol.nombre, descripcion: rol.descripcion })))
      .onConflictDoNothing();

    const permisos = await tx
      .select({ id: schema.permiso.id, codigo: schema.permiso.codigo })
      .from(schema.permiso);
    const permisoIdPorCodigo = new Map(permisos.map((p) => [p.codigo, p.id]));

    const roles = await tx.select({ id: schema.rol.id, nombre: schema.rol.nombre }).from(schema.rol);
    const rolIdPorNombre = new Map(roles.map((r) => [r.nombre, r.id]));

    const asignaciones = data.roles.flatMap((rol) => {
      const rolId = rolIdPorNombre.get(rol.nombre);
      if (!rolId) {
        throw new Error(`Rol sembrado no encontrado: ${rol.nombre}`);
      }

      return rol.permisos.map((codigo) => {
        const permisoId = permisoIdPorCodigo.get(codigo);
        if (!permisoId) {
          throw new Error(`Permiso ${codigo} del rol ${rol.nombre} no existe`);
        }
        return { rolId, permisoId };
      });
    });

    await tx
      .insert(schema.rolPermiso)
      .values(asignaciones)
      .onConflictDoNothing();

    await tx
      .insert(schema.usuario)
      .values(
        data.usuarios.map((usuario) => ({
          id: usuario.id,
          email: usuario.email,
          nombre: usuario.nombre,
        })),
      )
      .onConflictDoNothing();

    const usuarioRoles = data.usuarios.map((usuario) => {
      const rolId = rolIdPorNombre.get(usuario.rol);
      if (!rolId) {
        throw new Error(`Usuario ${usuario.email}: rol ${usuario.rol} no existe`);
      }
      return { usuarioId: usuario.id, rolId };
    });

    await tx
      .insert(schema.usuarioRol)
      .values(usuarioRoles)
      .onConflictDoNothing();
  });
}
