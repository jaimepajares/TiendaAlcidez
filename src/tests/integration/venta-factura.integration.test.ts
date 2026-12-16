import { and, eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleVentaFacturaRepository } from '../../infrastructure/persistence/repositories/DrizzleVentaFacturaRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Factura de venta y correlativo atómico contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repo: DrizzleVentaFacturaRepository;
  let clienteId: string;
  let itemId: string;
  let serieCcfId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    repo = new DrizzleVentaFacturaRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table venta_factura_detalle, venta_factura, venta_serie, cxc_documento, venta_orden_detalle, venta_orden, cliente, item, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
    const [cli] = await db.insert(schema.cliente).values({ tipoPersona: 'natural', nombres: 'Ana', apellidos: 'Venta', estado: 'activo', activo: true }).returning();
    clienteId = cli!.id;
    const [item] = await db.insert(schema.item).values({ codigo: 'IT-FV', nombre: 'Item FV', activo: true }).returning();
    itemId = item!.id;
    const serie = await repo.crearSerie({ tipoDte: 'ccf', serie: 'CCF001', correlativoDesde: 1, correlativoHasta: 100, actorId: null });
    serieCcfId = serie.id;
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('genera correlativos únicos y secuenciales bajo concurrencia', async () => {
    const serie = await repo.crearSerie({ tipoDte: 'consumidor_final', serie: 'CF001', correlativoDesde: 1, correlativoHasta: 50 });
    const emisiones = Array.from({ length: 10 }, (_, i) =>
      repo.emitir({
        clienteId,
        serieId: serie.id,
        tipoDte: 'consumidor_final',
        fechaEmision: '2026-12-06',
        monedaCodigo: 'USD',
        tipoPago: 'contado',
        detalles: [{ itemId, cantidad: '1', precioUnitario: `${i + 1}.0000` }],
      }),
    );

    const facturas = await Promise.all(emisiones);
    const correlativos = facturas.map((f) => f.numeroCorrelativo).sort((a, b) => a - b);
    expect(correlativos).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(facturas.map((f) => f.numeroControl)).size).toBe(10);
    expect(facturas.every((f) => f.estado === 'emitida')).toBe(true);
  });

  it('emite CCF y la factura no se elimina (solo anula)', async () => {
    const factura = await repo.emitir({
      clienteId,
      serieId: serieCcfId,
      tipoDte: 'ccf',
      fechaEmision: '2026-12-06',
      monedaCodigo: 'USD',
      tipoPago: 'contado',
      detalles: [{ itemId, cantidad: '2', precioUnitario: '15.0000' }],
    });
    expect(factura.tipoDte).toBe('ccf');
    expect(factura.numeroCorrelativo).toBe(1);
    expect(factura.total.toDecimalString()).toBe('30.00');

    const anulada = await repo.anular(factura.id);
    expect(anulada.estado).toBe('anulada');

    // no existe método de borrado; el registro permanece
    const encontrada = await repo.buscarPorId(factura.id);
    expect(encontrada?.estado).toBe('anulada');
    const enDb = await db.select().from(schema.ventaFactura).where(eq(schema.ventaFactura.id, factura.id));
    expect(enDb).toHaveLength(1);
  });

  it('rechaza emisión cuando la serie está agotada', async () => {
    const serie = await repo.crearSerie({ tipoDte: 'ccf', serie: 'CCF-AGOTADA', correlativoDesde: 1, correlativoHasta: 1 });
    await repo.emitir({ clienteId, serieId: serie.id, tipoDte: 'ccf', fechaEmision: '2026-12-06', monedaCodigo: 'USD', tipoPago: 'contado', detalles: [{ itemId, cantidad: '1', precioUnitario: '1.0000' }] });
    await expect(
      repo.emitir({ clienteId, serieId: serie.id, tipoDte: 'ccf', fechaEmision: '2026-12-06', monedaCodigo: 'USD', tipoPago: 'contado', detalles: [{ itemId, cantidad: '1', precioUnitario: '1.0000' }] }),
    ).rejects.toThrow(/agotada|inactiva|no disponible/i);
  });
});
