import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsultarAgingCxc } from '../../application/use-cases/finanzas/ConsultarAgingCxc';
import { ConsultarCxpPendientes } from '../../application/use-cases/finanzas/ConsultarCxpPendientes';
import { DrizzleFinanzasRepository } from '../../infrastructure/persistence/repositories/DrizzleFinanzasRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Consultas financieras (aging CxC y CxP pendientes)', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let finanzas: DrizzleFinanzasRepository;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    finanzas = new DrizzleFinanzasRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table cxp_pago_aplicacion, cxp_pago, cxc_cobro_aplicacion, cxc_cobro, cxp_documento, compra_factura, cxc_documento, proveedor, cliente, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('devuelve aging de CxC con días de mora y CxP pendientes', async () => {
    const [cliente] = await db.insert(schema.cliente).values({ tipoPersona: 'natural', nombres: 'Ana', apellidos: 'Reporte', estado: 'activo', activo: true }).returning();
    await db.insert(schema.cxcDocumento).values({
      clienteId: cliente!.id,
      fechaEmision: '2026-01-01',
      fechaVencimiento: '2026-02-01',
      monedaCodigo: 'USD',
      montoTotal: '100.00',
      saldoPendiente: '100.00',
      estado: 'pendiente',
    });

    const aging = await new ConsultarAgingCxc(finanzas).ejecutar({ hoy: '2026-03-16' });
    expect(aging).toHaveLength(1);
    expect(aging[0]!.diasMora).toBe(43);
    expect(aging[0]!.clienteId).toBe(cliente!.id);

    const [prov] = await db.insert(schema.proveedor).values({ tipoPersona: 'juridica', razonSocial: 'Prov Reporte', monedaCodigo: 'USD' }).returning();
    const [factura] = await db.insert(schema.compraFactura).values({
      proveedorId: prov!.id,
      numeroFacturaProveedor: 'F-REP-1',
      fechaEmision: '2026-03-01',
      monedaCodigo: 'USD',
      estado: 'aprobado',
      subtotal: '30.00',
      impuestoTotal: '0.00',
      total: '30.00',
    }).returning();
    await db.insert(schema.cxpDocumento).values({
      proveedorId: prov!.id,
      facturaId: factura!.id,
      fechaEmision: '2026-03-01',
      fechaVencimiento: '2026-03-31',
      monedaCodigo: 'USD',
      montoTotal: '30.00',
      saldoPendiente: '30.00',
      estado: 'pendiente',
    });

    const cxp = await new ConsultarCxpPendientes(finanzas).ejecutar();
    expect(cxp).toHaveLength(1);
    expect(cxp[0]!.proveedorId).toBe(prov!.id);
    expect(cxp[0]!.saldoPendiente).toBe('30.00');
  });
});
