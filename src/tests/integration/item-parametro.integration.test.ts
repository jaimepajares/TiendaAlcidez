import { count, eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleCatalogRepository } from '../../infrastructure/persistence/repositories/DrizzleCatalogRepository';
import * as schema from '../../infrastructure/persistence/schema';
import { seedCatalogs } from '../../infrastructure/persistence/seeds/seed-catalogs';
import { parametrosSistema } from '../../infrastructure/persistence/seeds/catalogs.data';

/**
 * Integración real contra PostgreSQL (T10).
 * Requiere `TEST_DATABASE_URL` apuntando a una base DEDICADA.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('ítems y parámetros contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repository: DrizzleCatalogRepository;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    repository = new DrizzleCatalogRepository(db);

    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`
      truncate table
        item, parametro_sistema,
        municipio, departamento, pais,
        categoria_cliente, lista_precio, moneda,
        categoria_proveedor, banco, zona, impuesto
      restart identity cascade
    `;
  }, 120_000);

  afterAll(async () => {
    await sqlClient?.end({ timeout: 5 });
  });

  it('siembra el parámetro de tolerancia de matching y es idempotente', async () => {
    await seedCatalogs(db);

    const parametro = await repository.obtenerParametro('tolerancia_matching_pct');
    expect(parametro).toEqual({
      clave: 'tolerancia_matching_pct',
      valor: '2',
      descripcion:
        'Tolerancia máxima (%) entre OC, recepción y factura para aprobar 3-way matching',
    });

    const [total] = await db.select({ total: count() }).from(schema.parametroSistema);
    expect(Number(total?.total ?? 0)).toBe(parametrosSistema.length);

    await seedCatalogs(db);
    const [totalLuego] = await db.select({ total: count() }).from(schema.parametroSistema);
    expect(Number(totalLuego?.total ?? 0)).toBe(parametrosSistema.length);
  }, 60_000);

  it('lee ítems activos por repositorio', async () => {
    await db.insert(schema.item).values([
      { codigo: 'HAR-001', nombre: 'Harina de trigo', descripcion: 'Saco 50 lb', activo: true },
      { codigo: 'AZU-001', nombre: 'Azúcar', descripcion: null, activo: false },
    ]);

    const activos = await repository.listItems();
    expect(activos).toHaveLength(1);
    expect(activos[0]).toMatchObject({ codigo: 'HAR-001', nombre: 'Harina de trigo', activo: true });

    const todos = await repository.listItems({ includeInactive: true });
    expect(todos).toHaveLength(2);

    // limpia para no afectar re-ejecuciones
    await db.delete(schema.item).where(eq(schema.item.codigo, 'HAR-001'));
    await db.delete(schema.item).where(eq(schema.item.codigo, 'AZU-001'));
  }, 60_000);
});
