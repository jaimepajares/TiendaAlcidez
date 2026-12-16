import { and, eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleVentaFacturaRepository } from '../../infrastructure/persistence/repositories/DrizzleVentaFacturaRepository';
import { DrizzleVentaNotaRepository } from '../../infrastructure/persistence/repositories/DrizzleVentaNotaRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Factura a crédito genera CxC y notas referencian factura (T22)', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let facturaRepo: DrizzleVentaFacturaRepository;
  let notaRepo: DrizzleVentaNotaRepository;
  let clienteId: string;
  let itemId: string;
  let serieFacturaId: string;
  let serieNcId: string;
  let serieNdId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    facturaRepo = new DrizzleVentaFacturaRepository(db);
    notaRepo = new DrizzleVentaNotaRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table venta_nota_debito_detalle, venta_nota_debito, venta_nota_credito_detalle, venta_nota_credito, cxc_documento, venta_factura_detalle, venta_factura, venta_serie, cliente, item, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
    const [cli] = await db.insert(schema.cliente).values({ tipoPersona: 'natural', nombres: 'Marta', apellidos: 'Credito', estado: 'activo', activo: true, limiteCredito: '1000.00', diasPlazo: 30 }).returning();
    clienteId = cli!.id;
    const [item] = await db.insert(schema.item).values({ codigo: 'IT-NC', nombre: 'Item NC', activo: true }).returning();
    itemId = item!.id;
    serieFacturaId = (await facturaRepo.crearSerie({ tipoDte: 'ccf', serie: 'CCF-NC', correlativoDesde: 1, correlativoHasta: 100 })).id;
    serieNcId = (await facturaRepo.crearSerie({ tipoDte: 'nota_credito', serie: 'NC001', correlativoDesde: 1, correlativoHasta: 100 })).id;
    serieNdId = (await facturaRepo.crearSerie({ tipoDte: 'nota_debito', serie: 'ND001', correlativoDesde: 1, correlativoHasta: 100 })).id;
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('factura a crédito genera CxC automáticamente (RN-VEN-02)', async () => {
    const factura = await facturaRepo.emitir({
      clienteId,
      serieId: serieFacturaId,
      tipoDte: 'ccf',
      fechaEmision: '2026-12-06',
      monedaCodigo: 'USD',
      tipoPago: 'credito',
      fechaVencimientoCredito: '2027-01-05',
      detalles: [{ itemId, cantidad: '2', precioUnitario: '50.0000' }],
    });

    expect(factura.tipoPago).toBe('credito');
    const cxc = await db.select().from(schema.cxcDocumento).where(eq(schema.cxcDocumento.facturaId, factura.id));
    expect(cxc).toHaveLength(1);
    expect(cxc[0]!.clienteId).toBe(clienteId);
    expect(cxc[0]!.montoTotal).toBe('100.00');
    expect(cxc[0]!.saldoPendiente).toBe('100.00');
    expect(cxc[0]!.fechaVencimiento).toBe('2027-01-05');
    expect(cxc[0]!.estado).toBe('pendiente');
  });

  it('notas de crédito y débito referencian factura', async () => {
    const factura = await facturaRepo.emitir({
      clienteId,
      serieId: serieFacturaId,
      tipoDte: 'ccf',
      fechaEmision: '2026-12-06',
      monedaCodigo: 'USD',
      tipoPago: 'contado',
      detalles: [{ itemId, cantidad: '1', precioUnitario: '10.0000' }],
    });

    const nc = await notaRepo.emitir({
      tipo: 'nota_credito', clienteId, facturaId: factura.id, serieId: serieNcId, fechaEmision: '2026-12-07', monedaCodigo: 'USD', motivo: 'Devolución',
      detalles: [{ itemId, cantidad: '1', precioUnitario: '10.0000' }],
    });
    expect(nc.facturaId).toBe(factura.id);
    expect(nc.tipo).toBe('nota_credito');
    expect(nc.total).toBe('10.00');

    const nd = await notaRepo.emitir({
      tipo: 'nota_debito', clienteId, facturaId: factura.id, serieId: serieNdId, fechaEmision: '2026-12-07', monedaCodigo: 'USD', motivo: 'Cargo extra',
      detalles: [{ itemId, cantidad: '1', precioUnitario: '5.0000' }],
    });
    expect(nd.facturaId).toBe(factura.id);
    expect(nd.tipo).toBe('nota_debito');

    const notas = await notaRepo.listarPorFactura(factura.id);
    expect(notas).toHaveLength(2);
    expect(notas.map((n) => n.tipo).sort()).toEqual(['nota_credito', 'nota_debito']);
  });
});
