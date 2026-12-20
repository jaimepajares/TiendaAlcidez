import { eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RegistrarPagoCxp } from '../../application/use-cases/finanzas/RegistrarPagoCxp';
import { DrizzleFinanzasRepository } from '../../infrastructure/persistence/repositories/DrizzleFinanzasRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Pago CxP con aplicación y RN-PROV-02 (T27)', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let finanzas: DrizzleFinanzasRepository;
  let proveedorId: string;
  let proveedorOtroId: string;
  let bancoId: string;
  let facturaSeq = 0;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    finanzas = new DrizzleFinanzasRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table cxp_pago_aplicacion, cxp_pago, cxc_cobro_aplicacion, cxc_cobro, cxp_documento, compra_factura, cxc_documento, proveedor_cuenta_banco, proveedor, banco, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
    const [banco] = await db.insert(schema.banco).values({ nombre: 'Banco Test', activo: true }).returning();
    bancoId = banco!.id;
    const [prov] = await db.insert(schema.proveedor).values({ tipoPersona: 'juridica', razonSocial: 'Proveedor Uno', monedaCodigo: 'USD' }).returning();
    proveedorId = prov!.id;
    const [prov2] = await db.insert(schema.proveedor).values({ tipoPersona: 'juridica', razonSocial: 'Proveedor Dos', monedaCodigo: 'USD' }).returning();
    proveedorOtroId = prov2!.id;
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  async function crearCxp(monto: string, saldo: string = monto) {
    facturaSeq += 1;
    const [factura] = await db.insert(schema.compraFactura).values({
      proveedorId,
      numeroFacturaProveedor: `FAC-${facturaSeq}`,
      fechaEmision: '2026-03-01',
      fechaVencimiento: '2026-03-31',
      monedaCodigo: 'USD',
      estado: 'aprobado',
      subtotal: monto,
      impuestoTotal: '0.00',
      total: monto,
    }).returning();
    const [row] = await db.insert(schema.cxpDocumento).values({
      proveedorId,
      facturaId: factura!.id,
      fechaEmision: '2026-03-01',
      fechaVencimiento: '2026-03-31',
      monedaCodigo: 'USD',
      montoTotal: monto,
      saldoPendiente: saldo,
      estado: 'pendiente',
    }).returning();
    return row!;
  }

  it('permite transferencia solo a cuenta homologada del proveedor', async () => {
    const [cuenta] = await db.insert(schema.proveedorCuentaBanco).values({
      proveedorId,
      bancoId,
      tipoCuenta: 'corriente',
      numeroCuenta: '123456',
      titular: 'Proveedor Uno',
      monedaCodigo: 'USD',
      homologada: true,
      esPrincipal: true,
    }).returning();
    const cxp = await crearCxp('200.00');
    const uc = new RegistrarPagoCxp(finanzas);

    const resultado = await uc.ejecutar({
      cxpDocumentoId: cxp.id,
      monto: '200.00',
      fecha: '2026-03-10',
      medioPago: 'transferencia',
      cuentaBancariaId: cuenta!.id,
      referencia: 'TR-1',
    });

    expect(resultado.saldoPendiente).toBe('0.00');
    expect(resultado.estado).toBe('pagado');
  });

  it('rechaza transferencia a cuenta no homologada, de otro proveedor o sin cuenta', async () => {
    const [noHomologada] = await db.insert(schema.proveedorCuentaBanco).values({
      proveedorId,
      bancoId,
      tipoCuenta: 'ahorro',
      numeroCuenta: 'NOHOMO',
      titular: 'Proveedor Uno',
      monedaCodigo: 'USD',
      homologada: false,
      esPrincipal: false,
    }).returning();
    const [cuentaOtro] = await db.insert(schema.proveedorCuentaBanco).values({
      proveedorId: proveedorOtroId,
      bancoId,
      tipoCuenta: 'corriente',
      numeroCuenta: 'OTRO',
      titular: 'Proveedor Dos',
      monedaCodigo: 'USD',
      homologada: true,
      esPrincipal: true,
    }).returning();

    const uc = new RegistrarPagoCxp(finanzas);

    const cxp1 = await crearCxp('50.00');
    await expect(uc.ejecutar({ cxpDocumentoId: cxp1.id, monto: '10.00', fecha: '2026-03-10', medioPago: 'transferencia', cuentaBancariaId: noHomologada!.id }))
      .rejects.toThrow(/RN-PROV-02|homologada/i);

    const cxp2 = await crearCxp('50.00');
    await expect(uc.ejecutar({ cxpDocumentoId: cxp2.id, monto: '10.00', fecha: '2026-03-10', medioPago: 'transferencia', cuentaBancariaId: cuentaOtro!.id }))
      .rejects.toThrow(/no pertenece/i);

    const cxp3 = await crearCxp('50.00');
    await expect(uc.ejecutar({ cxpDocumentoId: cxp3.id, monto: '10.00', fecha: '2026-03-10', medioPago: 'transferencia' }))
      .rejects.toThrow(/requiere una cuenta/i);
  });
});

