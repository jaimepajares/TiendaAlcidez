import { count, eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleCatalogRepository } from '../../infrastructure/persistence/repositories/DrizzleCatalogRepository';
import * as schema from '../../infrastructure/persistence/schema';
import { seedCatalogs } from '../../infrastructure/persistence/seeds/seed-catalogs';

/**
 * Integración real contra PostgreSQL. Requiere `TEST_DATABASE_URL` apuntando a
 * una base DEDICADA (se truncan los catálogos al iniciar). Si la variable no
 * está definida, la suite se omite para no ensuciar la base de desarrollo.
 *
 * Ejemplo:
 *   $env:TEST_DATABASE_URL = 'postgres://user:pass@localhost:5432/tienda_alcidez_test'
 *   npm test
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('catálogos contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repository: DrizzleCatalogRepository;

  const contarTodo = async () => {
    const [
      paises,
      departamentos,
      municipios,
      monedas,
      listasPrecio,
      categoriasCliente,
      categoriasProveedor,
      bancos,
      zonas,
      impuestos,
    ] = await Promise.all([
      db.select({ total: count() }).from(schema.pais),
      db.select({ total: count() }).from(schema.departamento),
      db.select({ total: count() }).from(schema.municipio),
      db.select({ total: count() }).from(schema.moneda),
      db.select({ total: count() }).from(schema.listaPrecio),
      db.select({ total: count() }).from(schema.categoriaCliente),
      db.select({ total: count() }).from(schema.categoriaProveedor),
      db.select({ total: count() }).from(schema.banco),
      db.select({ total: count() }).from(schema.zona),
      db.select({ total: count() }).from(schema.impuesto),
    ]);

    const total = (rows: { total: number }[]) => Number(rows[0]?.total ?? 0);

    return {
      paises: total(paises),
      departamentos: total(departamentos),
      municipios: total(municipios),
      monedas: total(monedas),
      listasPrecio: total(listasPrecio),
      categoriasCliente: total(categoriasCliente),
      categoriasProveedor: total(categoriasProveedor),
      bancos: total(bancos),
      zonas: total(zonas),
      impuestos: total(impuestos),
    };
  };

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    repository = new DrizzleCatalogRepository(db);

    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`
      truncate table
        municipio, departamento, pais,
        categoria_cliente, lista_precio, moneda,
        categoria_proveedor, banco, zona, impuesto
      restart identity cascade
    `;
  }, 120_000);

  afterAll(async () => {
    await sqlClient?.end({ timeout: 5 });
  });

  it('aplica la migración y siembra todos los catálogos', async () => {
    await seedCatalogs(db);

    await expect(contarTodo()).resolves.toEqual({
      paises: 1,
      departamentos: 14,
      municipios: 262,
      monedas: 1,
      listasPrecio: 2,
      categoriasCliente: 3,
      categoriasProveedor: 4,
      bancos: 9,
      zonas: 4,
      impuestos: 1,
    });
  }, 60_000);

  it('es idempotente: una segunda ejecución no duplica ni pisa datos', async () => {
    const antes = await contarTodo();
    await seedCatalogs(db);
    await expect(contarTodo()).resolves.toEqual(antes);
  }, 60_000);

  it('lee los catálogos por repositorio', async () => {
    const paises = await repository.listPaises();
    expect(paises).toEqual([{ codigo: 'SV', nombre: 'El Salvador' }]);

    const departamentos = await repository.listDepartamentos('SV');
    expect(departamentos).toHaveLength(14);
    expect(departamentos[0]?.codigo).toBe('01');
    expect(departamentos[0]?.nombre).toBe('Ahuachapán');

    const ahuachapan = departamentos[0]!;
    const municipios = await repository.listMunicipios(ahuachapan.id);
    expect(municipios).toHaveLength(12);
    expect(municipios.map((m) => m.nombre)).toContain('Ahuachapán');

    expect(await repository.listMonedas()).toEqual([
      { codigo: 'USD', nombre: 'Dólar estadounidense', simbolo: '$', decimales: 2 },
    ]);

    const listas = await repository.listListasPrecio();
    expect(listas).toHaveLength(2);
    expect(listas.filter((lista) => lista.esDefault)).toHaveLength(1);

    const categorias = await repository.listCategoriasCliente();
    expect(categorias).toHaveLength(3);
    expect(categorias.map((c) => c.descuentoMaxPct)).toEqual(['0.00', '0.00', '0.00']);

    const impuestos = await repository.listImpuestos();
    expect(impuestos).toHaveLength(1);
    expect(impuestos[0]).toMatchObject({ codigo: 'IVA-13', tipo: 'iva', tasa: '0.13000' });
  }, 60_000);

  it('filtra catálogos inactivos salvo que se pidan explícitamente', async () => {
    const [banco] = await db.select().from(schema.banco).limit(1);
    expect(banco).toBeDefined();

    await db
      .update(schema.banco)
      .set({ activo: false })
      .where(eq(schema.banco.id, banco!.id));

    try {
      expect(await repository.listBancos()).toHaveLength(8);
      expect(await repository.listBancos({ includeInactive: true })).toHaveLength(9);
    } finally {
      await db
        .update(schema.banco)
        .set({ activo: true })
        .where(eq(schema.banco.id, banco!.id));
    }
  }, 60_000);
});
