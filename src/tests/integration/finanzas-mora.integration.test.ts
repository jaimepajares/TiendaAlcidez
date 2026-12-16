import { and, eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EvaluarMoraCxc } from '../../application/use-cases/finanzas/EvaluarMoraCxc';
import { DrizzleAuditRepository } from '../../infrastructure/persistence/repositories/DrizzleAuditRepository';
import { DrizzleCatalogRepository } from '../../infrastructure/persistence/repositories/DrizzleCatalogRepository';
import { DrizzleClienteRepository } from '../../infrastructure/persistence/repositories/DrizzleClienteRepository';
import { DrizzleFinanzasRepository } from '../../infrastructure/persistence/repositories/DrizzleFinanzasRepository';
import * as schema from '../../infrastructure/persistence/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('Aging CxC y suspensión automática por mora (RN-CLI-03)', () => {
  let sqlClient: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let finanzas: DrizzleFinanzasRepository;
  let clientes: DrizzleClienteRepository;
  let catalogos: DrizzleCatalogRepository;
  let auditoria: DrizzleAuditRepository;

  beforeAll(async () => {
    const client = postgres(testDatabaseUrl!, { max: 1 });
    sqlClient = client;
    db = drizzle(client, { schema });
    finanzas = new DrizzleFinanzasRepository(db);
    clientes = new DrizzleClienteRepository(db);
    catalogos = new DrizzleCatalogRepository(db);
    auditoria = new DrizzleAuditRepository(db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    await client`truncate table cxc_cobro_aplicacion, cxc_cobro, cxp_pago_aplicacion, cxp_pago, cxc_documento, cxp_documento, audit_log, cliente, moneda, parametro_sistema restart identity cascade`;
    await db.insert(schema.moneda).values({ codigo: 'USD', nombre: 'Dólar', simbolo: '$', decimales: 2 }).onConflictDoNothing();
    await db.insert(schema.parametroSistema).values({
      clave: 'dias_mora_suspension_credito',
      valor: '30',
      descripcion: 'Umbral mora',
    }).onConflictDoNothing();
  }, 120_000);

  afterAll(async () => { await sqlClient?.end({ timeout: 5 }); });

  it('suspende cliente con CxC vencida y registra auditoría; respeta umbral configurable', async () => {
    const [vencido] = await db.insert(schema.cliente).values({
      tipoPersona: 'natural',
      nombres: 'Carlos',
      apellidos: 'Mora',
      estado: 'activo',
      activo: true,
      limiteCredito: '500.00',
    }).returning();
    const [alDia] = await db.insert(schema.cliente).values({
      tipoPersona: 'natural',
      nombres: 'Luisa',
      apellidos: 'AlDia',
      estado: 'activo',
      activo: true,
      limiteCredito: '500.00',
    }).returning();

    // Vencida hace 45 días (>= 30) => debe suspender
    await db.insert(schema.cxcDocumento).values({
      clienteId: vencido!.id,
      fechaEmision: '2026-01-01',
      fechaVencimiento: '2026-01-31',
      monedaCodigo: 'USD',
      montoTotal: '100.00',
      saldoPendiente: '100.00',
      estado: 'pendiente',
    });
    // Vencida hace 10 días (< 30) => no suspende
    await db.insert(schema.cxcDocumento).values({
      clienteId: alDia!.id,
      fechaEmision: '2026-03-01',
      fechaVencimiento: '2026-03-06',
      monedaCodigo: 'USD',
      montoTotal: '50.00',
      saldoPendiente: '50.00',
      estado: 'pendiente',
    });

    const useCase = new EvaluarMoraCxc(finanzas, clientes, catalogos, auditoria);
    const resultado = await useCase.ejecutar({ usuarioId: '00000000-0000-0000-0000-000000000099', hoy: '2026-03-16' });

    expect(resultado.umbralDias).toBe(30);
    expect(resultado.documentosVencidos).toBe(1);
    expect(resultado.clientesSuspendidos).toContain(vencido!.id);
    expect(resultado.clientesSuspendidos).not.toContain(alDia!.id);

    const clienteVencido = await db.select().from(schema.cliente).where(eq(schema.cliente.id, vencido!.id));
    expect(clienteVencido[0]!.estado).toBe('suspendido');

    const clienteAlDia = await db.select().from(schema.cliente).where(eq(schema.cliente.id, alDia!.id));
    expect(clienteAlDia[0]!.estado).toBe('activo');

    const auditorias = await db.select().from(schema.auditLog).where(and(
      eq(schema.auditLog.entidad, 'cliente'),
      eq(schema.auditLog.entidadId, vencido!.id),
      eq(schema.auditLog.accion, 'suspension_automatica_mora'),
    ));
    expect(auditorias).toHaveLength(1);
    expect((auditorias[0]!.cambios as any).motivo).toBe('RN-CLI-03');
  });

  it('respeta umbral configurable por parámetro', async () => {
    // Cambiar umbral a 60 días: la CxC de 45 días ya no debe suspender
    await db.update(schema.parametroSistema)
      .set({ valor: '60' })
      .where(eq(schema.parametroSistema.clave, 'dias_mora_suspension_credito'));

    const [cliente] = await db.insert(schema.cliente).values({
      tipoPersona: 'natural',
      nombres: 'Pedro',
      apellidos: 'Umbral',
      estado: 'activo',
      activo: true,
    }).returning();
    await db.insert(schema.cxcDocumento).values({
      clienteId: cliente!.id,
      fechaEmision: '2026-01-01',
      fechaVencimiento: '2026-01-31', // 44 días de mora al 2026-03-16
      monedaCodigo: 'USD',
      montoTotal: '80.00',
      saldoPendiente: '80.00',
      estado: 'pendiente',
    });

    const useCase = new EvaluarMoraCxc(finanzas, clientes, catalogos, auditoria);
    const resultado = await useCase.ejecutar({ usuarioId: '00000000-0000-0000-0000-000000000099', hoy: '2026-03-16' });

    expect(resultado.umbralDias).toBe(60);
    expect(resultado.clientesSuspendidos).not.toContain(cliente!.id);
    const row = await db.select().from(schema.cliente).where(eq(schema.cliente.id, cliente!.id));
    expect(row[0]!.estado).toBe('activo');
  });
});
