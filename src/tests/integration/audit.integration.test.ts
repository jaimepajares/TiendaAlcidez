import { eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleAuditRepository } from '../../infrastructure/persistence/repositories/DrizzleAuditRepository';
import * as schema from '../../infrastructure/persistence/schema';

/**
 * Integración real contra PostgreSQL. Requiere `TEST_DATABASE_URL` apuntando a
 * una base DEDICADA (se trunca `audit_log` al iniciar). Si la variable no está
 * definida, la suite se omite.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('auditoría contra PostgreSQL real', () => {
  let client: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repository: DrizzleAuditRepository;

  beforeAll(async () => {
    const connection = postgres(testDatabaseUrl!, { max: 1 });
    client = connection;
    db = drizzle(connection, { schema });
    repository = new DrizzleAuditRepository(db);

    await migrate(db, { migrationsFolder: 'drizzle' });
    await connection`truncate table audit_log restart identity cascade`;
  }, 120_000);

  afterAll(async () => {
    await client?.end({ timeout: 5 });
  });

  it('registra entradas append-only y las recupera por entidad', async () => {
    const entidadId = crypto.randomUUID();
    const actorId = crypto.randomUUID();

    const creada = await repository.record({
      actorId,
      entidad: 'cliente',
      entidadId,
      accion: 'crear',
      cambios: { nit: { anterior: null, nuevo: '0614-010190-101-1' } },
      ip: '2001:db8::1',
    });

    expect(creada).toMatchObject({
      actorId,
      entidad: 'cliente',
      entidadId,
      accion: 'crear',
      cambios: { nit: { anterior: null, nuevo: '0614-010190-101-1' } },
      ip: '2001:db8::1',
    });
    expect(creada.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    await repository.record({
      entidad: 'cliente',
      entidadId,
      accion: 'actualizar',
      cambios: { limite_credito: { anterior: '0.00', nuevo: '500.00' } },
    });
    await repository.record({
      entidad: 'proveedor',
      entidadId: crypto.randomUUID(),
      accion: 'crear',
    });

    const delCliente = await repository.list({ entidad: 'cliente', entidadId });
    expect(delCliente).toHaveLength(2);
    expect(delCliente.map((entrada) => entrada.accion).sort()).toEqual(['actualizar', 'crear']);

    expect(await repository.list()).toHaveLength(3);
    expect(await repository.list({ limit: 1 })).toHaveLength(1);
  }, 60_000);

  it('rechaza UPDATE y DELETE sobre audit_log', async () => {
    const entidadId = crypto.randomUUID();
    await repository.record({
      entidad: 'cliente',
      entidadId,
      accion: 'crear',
    });

    const antes = await repository.list();
    expect(antes.length).toBeGreaterThan(0);

    await expect(client!`update audit_log set accion = 'manipulado'`).rejects.toThrow(
      /append-only/,
    );
    await expect(client!`delete from audit_log`).rejects.toThrow(/append-only/);

    // Las filas siguen intactas y ninguna acción cambió.
    const despues = await repository.list();
    expect(despues).toHaveLength(antes.length);
    expect(despues.map((entrada) => entrada.accion)).not.toContain('manipulado');
  }, 60_000);

  it('agrega columnas de auditoría con defaults a los catálogos mutables', async () => {
    const [banco] = await db
      .insert(schema.banco)
      .values({ nombre: `Banco auditoría ${crypto.randomUUID()}` })
      .returning();

    try {
      expect(banco!.createdAt).toBeInstanceOf(Date);
      expect(banco!.updatedAt).toBeInstanceOf(Date);
      expect(banco!.createdAt.toISOString()).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(banco!.updatedAt.toISOString()).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(banco!.createdBy).toBeNull();
      expect(banco!.updatedBy).toBeNull();
    } finally {
      await db.delete(schema.banco).where(eq(schema.banco.id, banco!.id));
    }
  }, 60_000);
});
