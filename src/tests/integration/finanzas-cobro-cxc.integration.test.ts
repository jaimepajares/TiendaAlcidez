import { eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RegistrarCobroCxc } from '../../application/use-cases/finanzas/RegistrarCobroCxc';
import { DrizzleFinanzasRepository } from '../../infrastructure/persistence/repositories/DrizzleFinanzasRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Cobro CxC con aplicación a documento (T26)', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let finanzas: DrizzleFinanzasRepository;
  let clienteId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    finanzas = new DrizzleFinanzasRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table cxc_cobro_aplicacion, cxc_cobro, cxp_pago_aplicacion, cxp_pago, cxc_documento, cxp_documento, cliente, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
    const [cli] = await db.insert(schema.cliente).values({ tipoPersona: 'natural', nombres: 'Rosa', apellidos: 'Cobro', estado: 'activo', activo: true }).returning();
    clienteId = cli!.id;
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('aplica cobro parcial y luego liquida el saldo', async () => {
    const [cxc] = await db.insert(schema.cxcDocumento).values({
      clienteId,
      fechaEmision: '2026-03-01',
      fechaVencimiento: '2026-03-31',
      monedaCodigo: 'USD',
      montoTotal: '100.00',
      saldoPendiente: '100.00',
      estado: 'pendiente',
    }).returning();

    const uc = new RegistrarCobroCxc(finanzas);
    const parcial = await uc.ejecutar({ cxcDocumentoId: cxc!.id, monto: '40.00', fecha: '2026-03-10', referencia: 'COB-1' });
    expect(parcial.saldoPendiente).toBe('60.00');
    expect(parcial.estado).toBe('parcial');

    const pagado = await uc.ejecutar({ cxcDocumentoId: cxc!.id, monto: '60.00', fecha: '2026-03-15', referencia: 'COB-2' });
    expect(pagado.saldoPendiente).toBe('0.00');
    expect(pagado.estado).toBe('pagado');

    const aplicaciones = await db.select().from(schema.cxcCobroAplicacion).where(eq(schema.cxcCobroAplicacion.cxcDocumentoId, cxc!.id));
    expect(aplicaciones).toHaveLength(2);
    expect(aplicaciones.reduce((s, a) => s + Number(a.monto), 0)).toBe(100);
  });

  it('rechaza cobro que excede saldo', async () => {
    const [cxc] = await db.insert(schema.cxcDocumento).values({
      clienteId,
      fechaEmision: '2026-03-01',
      fechaVencimiento: '2026-03-31',
      monedaCodigo: 'USD',
      montoTotal: '50.00',
      saldoPendiente: '50.00',
      estado: 'pendiente',
    }).returning();
    const uc = new RegistrarCobroCxc(finanzas);
    await expect(uc.ejecutar({ cxcDocumentoId: cxc!.id, monto: '60.00', fecha: '2026-03-10' })).rejects.toThrow(/excede/i);
  });
});
