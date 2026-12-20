import { count } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ForbiddenError } from '../../domain/errors/ForbiddenError';
import { DrizzlePermissionRepository } from '../../infrastructure/persistence/repositories/DrizzlePermissionRepository';
import * as schema from '../../infrastructure/persistence/schema';
import { seedRbac } from '../../infrastructure/persistence/seeds/seed-rbac';
import { permisos as permisosSeed, roles as rolesSeed, usuarios as usuariosSeed } from '../../infrastructure/persistence/seeds/rbac.data';

/**
 * Integración real contra PostgreSQL. Requiere `TEST_DATABASE_URL` apuntando a
 * una base DEDICADA (se truncan las tablas de RBAC al iniciar). Si la variable
 * no está definida, la suite se omite.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('RBAC contra PostgreSQL real', () => {
  let client: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repository: DrizzlePermissionRepository;
  let guard: PermissionGuard;

  const contarTodo = async () => {
    const [permisos, roles, asignaciones, usuarios] = await Promise.all([
      db.select({ total: count() }).from(schema.permiso),
      db.select({ total: count() }).from(schema.rol),
      db.select({ total: count() }).from(schema.rolPermiso),
      db.select({ total: count() }).from(schema.usuarioRol),
    ]);

    const total = (rows: { total: number }[]) => Number(rows[0]?.total ?? 0);

    return {
      permisos: total(permisos),
      roles: total(roles),
      asignaciones: total(asignaciones),
      usuarios: total(usuarios),
    };
  };

  beforeAll(async () => {
    const connection = postgres(testDatabaseUrl!, { max: 1 });
    client = connection;
    db = drizzle(connection, { schema });
    repository = new DrizzlePermissionRepository(db);
    guard = new PermissionGuard(repository);

    await migrate(db, { migrationsFolder: 'drizzle' });
    await connection`
      truncate table usuario_rol, rol_permiso, usuario, rol, permiso
      restart identity cascade
    `;
  }, 120_000);

  afterAll(async () => {
    await client?.end({ timeout: 5 });
  });

  it('siembra permisos, roles y asignaciones', async () => {
    await seedRbac(db);

    await expect(contarTodo()).resolves.toEqual({
      permisos: permisosSeed.length,
      roles: rolesSeed.length,
      asignaciones: rolesSeed.reduce((total, rol) => total + rol.permisos.length, 0),
      usuarios: usuariosSeed.length,
    });
  }, 60_000);

  it('es idempotente: una segunda ejecución no duplica asignaciones', async () => {
    await seedRbac(db);

    await expect(contarTodo()).resolves.toEqual({
      permisos: permisosSeed.length,
      roles: rolesSeed.length,
      asignaciones: rolesSeed.reduce((total, rol) => total + rol.permisos.length, 0),
      usuarios: usuariosSeed.length,
    });
  }, 60_000);

  it('resuelve permisos efectivos según roles y estado del usuario', async () => {
    const [admin] = await db
      .insert(schema.usuario)
      .values({ email: 'admin@tienda.test', nombre: 'Administrador de prueba' })
      .returning();
    const [ventas] = await db
      .insert(schema.usuario)
      .values({ email: 'ventas@tienda.test', nombre: 'Ventas de prueba' })
      .returning();
    const [inactivo] = await db
      .insert(schema.usuario)
      .values({ email: 'inactivo@tienda.test', nombre: 'Usuario inactivo', activo: false })
      .returning();

    const roles = await db.select().from(schema.rol);
    const rolId = (nombre: string) => {
      const rol = roles.find((r) => r.nombre === nombre);
      if (!rol) throw new Error(`Rol no sembrado: ${nombre}`);
      return rol.id;
    };

    await db.insert(schema.usuarioRol).values([
      { usuarioId: admin!.id, rolId: rolId('Administrador') },
      { usuarioId: ventas!.id, rolId: rolId('Ventas') },
      { usuarioId: inactivo!.id, rolId: rolId('Administrador') },
    ]);

    const todos = permisosSeed.map((permiso) => permiso.codigo).sort();
    const permisosVentas = rolesSeed
      .find((rol) => rol.nombre === 'Ventas')!
      .permisos.slice()
      .sort();

    await expect(repository.listPermissionCodesForUser(admin!.id)).resolves.toEqual(todos);
    for (const codigo of todos) {
      await expect(guard.has(admin!.id, codigo)).resolves.toBe(true);
    }

    await expect(repository.listPermissionCodesForUser(ventas!.id)).resolves.toEqual(
      permisosVentas,
    );
    await expect(guard.has(ventas!.id, 'cliente.crear')).resolves.toBe(true);
    await expect(guard.has(ventas!.id, 'cliente.credito.aprobar')).resolves.toBe(false);
    await expect(guard.assert(ventas!.id, 'cliente.credito.aprobar')).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    // Un usuario inactivo conserva sus filas de RBAC, pero no permisos efectivos.
    await expect(guard.has(inactivo!.id, 'cliente.crear')).resolves.toBe(false);

    await expect(guard.has(crypto.randomUUID(), 'cliente.crear')).resolves.toBe(false);
  }, 60_000);
});
