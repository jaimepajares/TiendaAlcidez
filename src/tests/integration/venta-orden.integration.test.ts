import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CrearVentaOrden } from '../../application/use-cases/venta-orden/CrearVentaOrden';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import type { PermissionRepositoryPort } from '../../application/ports/PermissionRepositoryPort';
import { DrizzleClienteRepository } from '../../infrastructure/persistence/repositories/DrizzleClienteRepository';
import { DrizzleVentaOrdenRepository } from '../../infrastructure/persistence/repositories/DrizzleVentaOrdenRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const USUARIO = '11111111-1111-4111-8111-111111111111';

class FakePermissions implements PermissionRepositoryPort {
  constructor(private readonly allowed: Set<string>) {}
  async userHasPermission(_usuarioId: string, codigo: string): Promise<boolean> { return this.allowed.has(codigo); }
  async listPermissionCodesForUser(): Promise<string[]> { return [...this.allowed]; }
}

describe.skipIf(!testDatabaseUrl)('Orden de venta y RN-VEN-01 contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let ordenRepo: DrizzleVentaOrdenRepository;
  let clienteRepo: DrizzleClienteRepository;
  let clienteId: string;
  let itemId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    ordenRepo = new DrizzleVentaOrdenRepository(db);
    clienteRepo = new DrizzleClienteRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table cxc_documento, venta_orden_detalle, venta_orden, cliente, item, moneda restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
    const [item] = await db.insert(schema.item).values({ codigo: 'IT-OV', nombre: 'Item OV', activo: true }).returning();
    itemId = item!.id;
    const [cli] = await db.insert(schema.cliente).values({
      tipoPersona: 'natural', nombres: 'Luis', apellidos: 'Cliente', estado: 'activo', activo: true, limiteCredito: '100.00', diasPlazo: 30,
    }).returning();
    clienteId = cli!.id;
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('bloquea crédito cuando exposición excede límite y permite con aprobación', async () => {
    // Exposición previa: CxC pendiente 40 + orden confirmada no facturada 30 = 70
    await db.insert(schema.cxcDocumento).values({
      clienteId,
      fechaEmision: '2026-12-01',
      fechaVencimiento: '2026-12-31',
      monedaCodigo: 'USD',
      montoTotal: '40.00',
      saldoPendiente: '40.00',
      estado: 'pendiente',
    });
    const [ordenConfirmada] = await db.insert(schema.ventaOrden).values({
      clienteId,
      fecha: '2026-12-02',
      monedaCodigo: 'USD',
      tipoPago: 'credito',
      estado: 'confirmada',
      subtotal: '30.00',
      impuestoTotal: '0.00',
      total: '30.00',
    }).returning();
    await db.insert(schema.ventaOrdenDetalle).values({
      ordenId: ordenConfirmada!.id,
      itemId,
      cantidad: '1',
      precioUnitario: '30.0000',
      descuento: '0.00',
      subtotal: '30.00',
    });

    const sinAprobacion = new CrearVentaOrden(ordenRepo, clienteRepo, new PermissionGuard(new FakePermissions(new Set())));
    await expect(
      sinAprobacion.ejecutar({
        usuarioId: USUARIO,
        clienteId,
        fecha: '2026-12-06',
        tipoPago: 'credito',
        monedaCodigo: 'USD',
        detalles: [{ itemId, cantidad: '1', precioUnitario: '50.0000' }], // 70 + 50 = 120 > 100
      }),
    ).rejects.toThrow(/venta\.credito\.aprobar/);

    const conAprobacion = new CrearVentaOrden(ordenRepo, clienteRepo, new PermissionGuard(new FakePermissions(new Set(['venta.credito.aprobar']))));
    const creada = await conAprobacion.ejecutar({
      usuarioId: USUARIO,
      clienteId,
      fecha: '2026-12-06',
      tipoPago: 'credito',
      monedaCodigo: 'USD',
      detalles: [{ itemId, cantidad: '1', precioUnitario: '50.0000' }],
    });
    expect(creada.total.toDecimalString()).toBe('50.00');
    expect(creada.tipoPago).toBe('credito');
  });

  it('permite crédito dentro del límite sin aprobación', async () => {
    const [cli] = await db.insert(schema.cliente).values({
      tipoPersona: 'natural', nombres: 'Ana', apellidos: 'Libre', estado: 'activo', activo: true, limiteCredito: '500.00', diasPlazo: 30,
    }).returning();
    const uc = new CrearVentaOrden(ordenRepo, clienteRepo, new PermissionGuard(new FakePermissions(new Set())));
    const creada = await uc.ejecutar({
      usuarioId: USUARIO,
      clienteId: cli!.id,
      fecha: '2026-12-06',
      tipoPago: 'credito',
      monedaCodigo: 'USD',
      detalles: [{ itemId, cantidad: '2', precioUnitario: '10.0000' }],
    });
    expect(creada.estado).toBe('borrador');
    expect(creada.total.toDecimalString()).toBe('20.00');
  });
});
