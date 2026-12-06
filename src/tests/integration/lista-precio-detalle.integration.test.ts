import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleListaPrecioDetalleRepository } from '../../infrastructure/persistence/repositories/DrizzleListaPrecioDetalleRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Lista de precio detalle contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repo: DrizzleListaPrecioDetalleRepository;
  let listaId: string;
  let itemId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    repo = new DrizzleListaPrecioDetalleRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table lista_precio_detalle, lista_precio, item, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
    const [lista] = await db.insert(schema.listaPrecio).values({ nombre: 'Mayoreo', monedaCodigo: 'USD', esDefault: false, activo: true }).returning();
    listaId = lista!.id;
    const [item] = await db.insert(schema.item).values({ codigo: 'IT-LP', nombre: 'Item LP', activo: true }).returning();
    itemId = item!.id;
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('inserta y actualiza precio por item/lista (upsert)', async () => {
    const creado = await repo.upsert({ listaPrecioId: listaId, itemId, precioUnitario: '10.5000' });
    expect(creado.precioUnitario).toBe('10.5000');
    const actualizado = await repo.upsert({ listaPrecioId: listaId, itemId, precioUnitario: '12.0000' });
    expect(actualizado.precioUnitario).toBe('12.0000');
    const listado = await repo.listarPorLista(listaId);
    expect(listado).toHaveLength(1);
    const encontrado = await repo.buscarPrecio(listaId, itemId);
    expect(encontrado?.precioUnitario).toBe('12.0000');
  });
});
