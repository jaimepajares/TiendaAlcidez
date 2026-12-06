import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CompraOrden } from '../../domain/entities/CompraOrden';
import { DrizzleCompraOrdenRepository } from '../../infrastructure/persistence/repositories/DrizzleCompraOrdenRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('órdenes de compra contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repo: DrizzleCompraOrdenRepository;
  let itemId: string;
  let proveedorId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    repo = new DrizzleCompraOrdenRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`
      truncate table
        compra_orden_detalle, compra_orden,
        compra_requisicion_detalle, compra_requisicion,
        proveedor_cuenta_banco, proveedor_contacto, proveedor_direccion, proveedor,
        item, parametro_sistema,
        municipio, departamento, pais,
        categoria_cliente, lista_precio, moneda,
        categoria_proveedor, banco, zona, impuesto
      restart identity cascade
    `;
    const [moneda] = await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing().returning();
    const monedaCodigo = moneda?.codigo ?? 'USD';
    const [prov] = await db.insert(schema.proveedor).values({
      tipoPersona: 'juridica', razonSocial: 'Proveedor OC', monedaCodigo, estado: 'activo', activo: true,
    }).returning();
    proveedorId = prov!.id;
    const [item] = await db.insert(schema.item).values({ codigo: 'IT-OC', nombre: 'Item OC', activo: true }).returning();
    itemId = item!.id;
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('crea y recupera orden con totales', async () => {
    const orden = CompraOrden.crear({
      proveedorId,
      fecha: '2026-12-06',
      monedaCodigo: 'USD',
      detalles: [{ itemId, cantidad: '2', precioUnitario: '10.0000', descuento: '1.00' }],
    });
    const creada = await repo.crear(orden);
    expect(creada.total.toDecimalString()).toBe('19.00');
    const encontrada = await repo.buscarPorId(creada.id);
    expect(encontrada?.detalles).toHaveLength(1);
    expect(encontrada?.subtotal.toDecimalString()).toBe('19.00');
  }, 60_000);
});
