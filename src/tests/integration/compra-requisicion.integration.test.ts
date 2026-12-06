import { count, eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CompraRequisicion } from '../../domain/entities/CompraRequisicion';
import { DrizzleCompraRequisicionRepository } from '../../infrastructure/persistence/repositories/DrizzleCompraRequisicionRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('requisiciones de compra contra PostgreSQL real', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repo: DrizzleCompraRequisicionRepository;
  let itemId: string;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    repo = new DrizzleCompraRequisicionRepository(db);

    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`
      truncate table
        compra_requisicion_detalle, compra_requisicion,
        item, parametro_sistema,
        municipio, departamento, pais,
        categoria_cliente, lista_precio, moneda,
        categoria_proveedor, banco, zona, impuesto
      restart identity cascade
    `;

    const [item] = await db
      .insert(schema.item)
      .values({ codigo: 'MAT-001', nombre: 'Materia prima prueba', activo: true })
      .returning();
    itemId = item!.id;
  }, 120_000);

  afterAll(async () => {
    await sqlClient?.end({ timeout: 5 });
  });

  it('crea y lista una requisición en borrador con detalles', async () => {
    const req = CompraRequisicion.crear({
      fecha: '2026-12-06',
      observaciones: 'Compra urgente',
      detalles: [{ itemId, cantidad: '10.0000', observaciones: 'Línea 1' }],
      createdBy: '00000000-0000-0000-0000-000000000001',
      updatedBy: '00000000-0000-0000-0000-000000000001',
    });

    const creada = await repo.crear(req);
    expect(creada.estado).toBe('borrador');
    expect(creada.detalles).toHaveLength(1);
    expect(creada.detalles[0]?.cantidad).toBe('10.0000');

    const encontrada = await repo.buscarPorId(creada.id);
    expect(encontrada?.observaciones).toBe('Compra urgente');
    expect(encontrada?.detalles[0]?.itemId).toBe(itemId);

    const lista = await repo.listar();
    expect(lista.length).toBeGreaterThanOrEqual(1);
  }, 60_000);

  it('actualiza borrador y transiciona estados', async () => {
    const req = CompraRequisicion.crear({
      fecha: '2026-12-06',
      detalles: [{ itemId, cantidad: '5' }],
    });
    const creada = await repo.crear(req);

    const editada = creada.actualizarBorrador({
      observaciones: 'Editada',
      detalles: [{ itemId, cantidad: '7.5000' }],
    });
    const guardada = await repo.actualizar(editada);
    expect(guardada.observaciones).toBe('Editada');
    expect(guardada.detalles[0]?.cantidad).toBe('7.5000');

    const pendiente = guardada.transicionar('pendiente_aprobacion');
    const guardadaPendiente = await repo.actualizar(pendiente);
    expect(guardadaPendiente.estado).toBe('pendiente_aprobacion');

    const aprobada = guardadaPendiente.transicionar('aprobado');
    const guardadaAprobada = await repo.actualizar(aprobada);
    expect(guardadaAprobada.estado).toBe('aprobado');

    // no debe permitir editar una aprobada
    expect(() => guardadaAprobada.actualizarBorrador({ observaciones: 'x' })).toThrow();
  }, 60_000);

  it('rechaza transición inválida', async () => {
    const req = CompraRequisicion.crear({
      fecha: '2026-12-06',
      detalles: [{ itemId, cantidad: '1' }],
    });
    const creada = await repo.crear(req);
    expect(() => creada.transicionar('aprobado')).toThrow();
  }, 60_000);

  it('persiste anulación desde pendiente', async () => {
    const req = CompraRequisicion.crear({
      fecha: '2026-12-06',
      detalles: [{ itemId, cantidad: '2' }],
    });
    const creada = await repo.crear(req);
    const pendiente = await repo.actualizar(creada.transicionar('pendiente_aprobacion'));
    const anulada = await repo.actualizar(pendiente.transicionar('anulado'));
    expect(anulada.estado).toBe('anulado');

    const [total] = await db.select({ total: count() }).from(schema.compraRequisicion);
    expect(Number(total?.total ?? 0)).toBeGreaterThanOrEqual(3);
  }, 60_000);
});
