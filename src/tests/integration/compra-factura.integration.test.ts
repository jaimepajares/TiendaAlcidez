import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CompraFactura } from '../../domain/entities/CompraFactura';
import { CompraOrden } from '../../domain/entities/CompraOrden';
import { DrizzleCompraFacturaRepository } from '../../infrastructure/persistence/repositories/DrizzleCompraFacturaRepository';
import { DrizzleCompraOrdenRepository } from '../../infrastructure/persistence/repositories/DrizzleCompraOrdenRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Factura de proveedor, 3-way matching y CxP contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let ordenRepo: DrizzleCompraOrdenRepository;
  let facturaRepo: DrizzleCompraFacturaRepository;
  let itemId: string;
  let proveedorCreditoId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    ordenRepo = new DrizzleCompraOrdenRepository(db);
    facturaRepo = new DrizzleCompraFacturaRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`
      truncate table
        cxp_documento, compra_factura_orden, compra_factura_detalle, compra_factura,
        compra_recepcion_detalle, compra_recepcion,
        compra_orden_detalle, compra_orden,
        compra_requisicion_detalle, compra_requisicion,
        proveedor_cuenta_banco, proveedor_contacto, proveedor_direccion, proveedor,
        item, parametro_sistema,
        municipio, departamento, pais,
        categoria_cliente, lista_precio, moneda,
        categoria_proveedor, banco, zona, impuesto
      restart identity cascade
    `;
    const [moneda] = await db
      .insert(schema.moneda)
      .values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 })
      .onConflictDoNothing()
      .returning();
    const monedaCodigo = moneda?.codigo ?? 'USD';
    const [prov] = await db
      .insert(schema.proveedor)
      .values({
        tipoPersona: 'juridica',
        razonSocial: 'Proveedor Credito',
        monedaCodigo,
        estado: 'activo',
        activo: true,
        tipoPagoPreferido: 'credito',
        diasPlazo: 30,
      })
      .returning();
    proveedorCreditoId = prov!.id;
    const [item] = await db
      .insert(schema.item)
      .values({ codigo: 'IT-F1', nombre: 'Item Factura', activo: true })
      .returning();
    itemId = item!.id;
    await db
      .insert(schema.parametroSistema)
      .values({ clave: 'tolerancia_matching_pct', valor: '2', descripcion: 'Tolerancia %' })
      .onConflictDoNothing();
  }, 120_000);

  afterAll(async () => {
    await sqlClient?.end({ timeout: 5 });
  });

  async function crearOrdenAprobada(precioUnitario: string) {
    const orden = CompraOrden.crear({
      proveedorId: proveedorCreditoId,
      fecha: '2026-12-01',
      monedaCodigo: 'USD',
      detalles: [{ itemId, cantidad: '10', precioUnitario }],
    });
    const creada = await ordenRepo.crear(orden);
    return ordenRepo.actualizar(creada.transicionar('pendiente_aprobacion').transicionar('aprobado'));
  }

  it('aprueba factura dentro de tolerancia y genera CxP con vencimiento correcto (RN-COM-01/02)', async () => {
    const orden = await crearOrdenAprobada('100.0000');
    const linea = orden.detalles[0]!;

    // Precio 101.50 difiere 1.5% de 100.00 => dentro de tolerancia (2%).
    const factura = CompraFactura.crear({
      proveedorId: proveedorCreditoId,
      numeroFacturaProveedor: 'FAC-001',
      fechaEmision: '2026-12-06',
      monedaCodigo: 'USD',
      detalles: [
        { ordenDetalleId: linea.id, itemId, cantidad: '10', precioUnitario: '101.5000' },
      ],
    });

    const resultado = await facturaRepo.registrar(factura, [orden.id]);
    expect(resultado.factura.estado).toBe('aprobado');
    expect(resultado.cxp).not.toBeNull();
    expect(resultado.cxp?.fechaEmision).toBe('2026-12-06');
    expect(resultado.cxp?.fechaVencimiento).toBe('2027-01-05'); // +30 días
    expect(resultado.cxp?.montoTotal).toBe(resultado.factura.total.toDecimalString());
    expect(resultado.cxp?.saldoPendiente).toBe(resultado.factura.total.toDecimalString());
    expect(await ordenRepo.tieneDocumentosVinculados(orden.id)).toBe(true);
  }, 60_000);

  it('marca revisión por discrepancia cuando el precio excede la tolerancia (RN-COM-01)', async () => {
    const orden = await crearOrdenAprobada('100.0000');
    const linea = orden.detalles[0]!;

    // Precio 105.00 difiere 5% > 2% => discrepancia.
    const factura = CompraFactura.crear({
      proveedorId: proveedorCreditoId,
      numeroFacturaProveedor: 'FAC-002',
      fechaEmision: '2026-12-06',
      monedaCodigo: 'USD',
      detalles: [
        { ordenDetalleId: linea.id, itemId, cantidad: '10', precioUnitario: '105.0000' },
      ],
    });

    const resultado = await facturaRepo.registrar(factura, [orden.id]);
    expect(resultado.factura.estado).toBe('revision_discrepancia');
    expect(resultado.cxp).toBeNull();
  }, 60_000);
});
