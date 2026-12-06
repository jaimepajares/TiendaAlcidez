import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { VentaCotizacion } from '../../domain/entities/VentaCotizacion';
import { DrizzleVentaCotizacionRepository } from '../../infrastructure/persistence/repositories/DrizzleVentaCotizacionRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
describe.skipIf(!testDatabaseUrl)('Cotización de venta contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined; let db: PostgresJsDatabase<typeof schema>; let repo: DrizzleVentaCotizacionRepository; let clienteId: string; let itemId: string;
  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 }); sqlClient = client; db = drizzle(client, { schema }); repo = new DrizzleVentaCotizacionRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table venta_cotizacion_detalle, venta_cotizacion, cliente, item, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo:'USD', nombre:'Dólar', simbolo:'$', decimales:2 }).onConflictDoNothing();
    const [cli] = await db.insert(schema.cliente).values({ tipoPersona:'natural', nombres:'Ana', apellidos:'Pérez', estado:'activo', activo:true }).returning();
    clienteId = cli!.id;
    const [item] = await db.insert(schema.item).values({ codigo:'IT-COT', nombre:'Item Cot', activo:true }).returning();
    itemId = item!.id;
  }, 120_000);
  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('crea cotización, la aprueba y la marca convertida', async () => {
    const cot = VentaCotizacion.crear({ clienteId, fechaEmision:'2026-12-06', fechaVencimiento:'2026-12-20', monedaCodigo:'USD', detalles:[{ itemId, cantidad:'2', precioUnitario:'10.0000' }] });
    const creada = await repo.crear(cot);
    expect(creada.total.toDecimalString()).toBe('20.00');
    const aprobada = await repo.actualizar(creada.transicionar('aprobada'));
    expect(aprobada.estado).toBe('aprobada');
    const convertida = await repo.actualizar(aprobada.transicionar('convertida'));
    expect(convertida.estado).toBe('convertida');
    const encontrada = await repo.buscarPorId(creada.id);
    expect(encontrada?.detalles).toHaveLength(1);
  });
});
