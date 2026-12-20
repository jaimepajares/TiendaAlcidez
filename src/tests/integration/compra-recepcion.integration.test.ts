import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CompraOrden } from '../../domain/entities/CompraOrden';
import { CompraRecepcion } from '../../domain/entities/CompraRecepcion';
import { DrizzleCompraOrdenRepository } from '../../infrastructure/persistence/repositories/DrizzleCompraOrdenRepository';
import { DrizzleCompraRecepcionRepository } from '../../infrastructure/persistence/repositories/DrizzleCompraRecepcionRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Recepciones de mercadería contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let ordenRepo: DrizzleCompraOrdenRepository;
  let recepcionRepo: DrizzleCompraRecepcionRepository;
  let itemA: string;
  let itemB: string;
  let proveedorId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    ordenRepo = new DrizzleCompraOrdenRepository(db);
    recepcionRepo = new DrizzleCompraRecepcionRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`
      truncate table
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
      .values({ tipoPersona: 'juridica', razonSocial: 'Proveedor Recep', monedaCodigo, estado: 'activo', activo: true })
      .returning();
    proveedorId = prov!.id;
    const items = await db
      .insert(schema.item)
      .values([
        { codigo: 'IT-R1', nombre: 'Item R1', activo: true },
        { codigo: 'IT-R2', nombre: 'Item R2', activo: true },
      ])
      .returning();
    itemA = items[0]!.id;
    itemB = items[1]!.id;
  }, 120_000);

  afterAll(async () => {
    await sqlClient?.end({ timeout: 5 });
  });

  async function crearOrdenAprobada(cantidades: { itemId: string; cantidad: string }[]) {
    const orden = CompraOrden.crear({
      proveedorId,
      fecha: '2026-12-06',
      monedaCodigo: 'USD',
      detalles: cantidades.map((c) => ({ itemId: c.itemId, cantidad: c.cantidad, precioUnitario: '5.0000' })),
    });
    const creada = await ordenRepo.crear(orden);
    const aprobada = creada
      .transicionar('pendiente_aprobacion')
      .transicionar('aprobado');
    return ordenRepo.actualizar(aprobada);
  }

  it('registra recepción parcial y luego completa, actualizando estado de la OC', async () => {
    const orden = await crearOrdenAprobada([
      { itemId: itemA, cantidad: '10' },
      { itemId: itemB, cantidad: '4' },
    ]);
    const lineaA = orden.detalles.find((d) => d.itemId === itemA)!;
    const lineaB = orden.detalles.find((d) => d.itemId === itemB)!;

    const parcial = CompraRecepcion.crear({
      ordenId: orden.id,
      fecha: '2026-12-07',
      detalles: [
        { ordenDetalleId: lineaA.id, cantidadRecibida: '3' },
        { ordenDetalleId: lineaB.id, cantidadRecibida: '4' },
      ],
    });
    const r1 = await recepcionRepo.registrar(parcial);
    expect(r1.detalles).toHaveLength(2);

    const trasParcial = await ordenRepo.buscarPorId(orden.id);
    expect(trasParcial?.estado).toBe('parcial');
    expect(await ordenRepo.tieneDocumentosVinculados(orden.id)).toBe(true);

    const final = CompraRecepcion.crear({
      ordenId: orden.id,
      fecha: '2026-12-08',
      detalles: [{ ordenDetalleId: lineaA.id, cantidadRecibida: '7' }],
    });
    await recepcionRepo.registrar(final);

    const trasFinal = await ordenRepo.buscarPorId(orden.id);
    expect(trasFinal?.estado).toBe('completado');

    const recepciones = await recepcionRepo.listarPorOrden(orden.id);
    expect(recepciones).toHaveLength(2);
  }, 60_000);

  it('rechaza una recepción que excede la cantidad ordenada (incluye previas)', async () => {
    const orden = await crearOrdenAprobada([{ itemId: itemA, cantidad: '5' }]);
    const linea = orden.detalles[0]!;

    await recepcionRepo.registrar(
      CompraRecepcion.crear({
        ordenId: orden.id,
        fecha: '2026-12-07',
        detalles: [{ ordenDetalleId: linea.id, cantidadRecibida: '3' }],
      }),
    );

    await expect(
      recepcionRepo.registrar(
        CompraRecepcion.crear({
          ordenId: orden.id,
          fecha: '2026-12-08',
          detalles: [{ ordenDetalleId: linea.id, cantidadRecibida: '3' }],
        }),
      ),
    ).rejects.toThrow(/excede la ordenada/);

    // La OC sigue parcial y no se insertó la recepción fallida.
    const actual = await ordenRepo.buscarPorId(orden.id);
    expect(actual?.estado).toBe('parcial');
    expect(await recepcionRepo.listarPorOrden(orden.id)).toHaveLength(1);
  }, 60_000);
});
