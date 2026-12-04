import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Cliente } from '../../domain/entities/Cliente';
import { Money } from '../../domain/value-objects/Money';
import { DrizzleClienteRepository } from '../../infrastructure/persistence/repositories/DrizzleClienteRepository';
import * as schema from '../../infrastructure/persistence/schema';

/**
 * Integración real contra PostgreSQL. Requiere `TEST_DATABASE_URL` apuntando a
 * una base DEDICADA (se trunca `cliente` al iniciar). Si la variable no está
 * definida, la suite se omite.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const NIT_VALIDO = '0614-050707-104-8';
const NIT_ALTERNATIVO = '0614-050707-010-2';

/**
 * Drizzle envuelve el error de PostgreSQL en `DrizzleQueryError`: el mensaje
 * superior es `Failed query: ...` y el detalle (incluido `constraint_name`)
 * viaja en `cause`. Este helper verifica la restricción real que falló.
 */
async function esperarErrorDeRestriccion(
  promesa: Promise<unknown>,
  restriccion: string,
): Promise<void> {
  const error = await promesa.then(
    () => null,
    (caught: unknown) => caught,
  );

  expect(error).toBeTruthy();
  const cause = (error as { cause?: { constraint_name?: string } }).cause;
  expect(cause?.constraint_name).toBe(restriccion);
}

describe.skipIf(!testDatabaseUrl)('clientes contra PostgreSQL real', () => {
  let client: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repository: DrizzleClienteRepository;

  beforeAll(async () => {
    const connection = postgres(testDatabaseUrl!, { max: 1 });
    client = connection;
    db = drizzle(connection, { schema });
    repository = new DrizzleClienteRepository(db);

    await migrate(db, { migrationsFolder: 'drizzle' });
    await connection`truncate table cliente restart identity cascade`;
  }, 120_000);

  afterAll(async () => {
    await client?.end({ timeout: 5 });
  });

  it('da de alta, consulta, lista y edita clientes', async () => {
    const actorId = crypto.randomUUID();

    const natural = await repository.crear(
      Cliente.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        dui: '00016297-5',
        limiteCredito: Money.fromDecimalString('250.00'),
        diasPlazo: 30,
        createdBy: actorId,
      }),
    );

    const juridica = await repository.crear(
      Cliente.crear({
        tipoPersona: 'juridica',
        razonSocial: 'Distribuidora X, S.A. de C.V.',
        nit: NIT_VALIDO,
        nrc: '01234567',
        esContribuyenteIva: true,
      }),
    );

    expect(natural.id).toBeTruthy();
    expect(natural.createdBy).toBe(actorId);
    expect(natural.createdAt).toBeInstanceOf(Date);
    expect(juridica.razonSocial).toBe('Distribuidora X, S.A. de C.V.');
    expect(juridica.nit?.valor).toBe('06140507071048');

    const encontrado = await repository.buscarPorId(natural.id);
    expect(encontrado).not.toBeNull();
    expect(encontrado!.nombres).toBe('Ana');
    expect(encontrado!.dui?.valor).toBe('000162975');
    expect(encontrado!.limiteCredito.toDecimalString()).toBe('250.00');

    const todos = await repository.listar();
    expect(todos.map((cliente) => cliente.id)).toEqual(
      expect.arrayContaining([natural.id, juridica.id]),
    );

    const actualizado = await repository.actualizar(
      natural.actualizar({
        estado: 'suspendido',
        limiteCredito: Money.fromDecimalString('500.00'),
        diasPlazo: 60,
        updatedBy: actorId,
      }),
    );

    expect(actualizado.id).toBe(natural.id);
    expect(actualizado.createdAt.getTime()).toBe(natural.createdAt.getTime());
    expect(actualizado.createdBy).toBe(actorId);
    expect(actualizado.updatedBy).toBe(actorId);
    expect(actualizado.estado).toBe('suspendido');
    expect(actualizado.limiteCredito.toDecimalString()).toBe('500.00');
    expect(actualizado.diasPlazo.valor).toBe(60);

    const releido = await repository.buscarPorId(natural.id);
    expect(releido!.estado).toBe('suspendido');
    expect(releido!.limiteCredito.toDecimalString()).toBe('500.00');
  }, 60_000);

  it('rechaza identificadores fiscales duplicados y permite nulos repetidos', async () => {
    const primero = await repository.crear(
      Cliente.crear({
        tipoPersona: 'natural',
        nombres: 'Carlos',
        apellidos: 'Ruiz',
        nit: NIT_ALTERNATIVO,
      }),
    );
    expect(primero.nit?.valor).toBe('06140507070102');

    await esperarErrorDeRestriccion(
      repository.crear(
        Cliente.crear({
          tipoPersona: 'juridica',
          razonSocial: 'Otra empresa',
          nit: NIT_ALTERNATIVO,
        }),
      ),
      'cliente_nit_uq',
    );

    const sinNitA = await repository.crear(
      Cliente.crear({ tipoPersona: 'natural', nombres: 'Sin', apellidos: 'Nit A' }),
    );
    const sinNitB = await repository.crear(
      Cliente.crear({ tipoPersona: 'natural', nombres: 'Sin', apellidos: 'Nit B' }),
    );

    expect(sinNitA.nit).toBeNull();
    expect(sinNitB.nit).toBeNull();
  }, 60_000);

  it('aplica los checks de persona y de límites en la base', async () => {
    await esperarErrorDeRestriccion(
      db.insert(schema.cliente).values({
        tipoPersona: 'juridica',
        nombres: 'Sin',
        apellidos: 'Razón social',
      }),
      'cliente_persona_chk',
    );

    await esperarErrorDeRestriccion(
      db.insert(schema.cliente).values({
        tipoPersona: 'natural',
        nombres: 'Sin',
      }),
      'cliente_persona_chk',
    );

    await esperarErrorDeRestriccion(
      db.insert(schema.cliente).values({
        tipoPersona: 'natural',
        nombres: 'Limite',
        apellidos: 'Negativo',
        limiteCredito: '-1.00',
      }),
      'cliente_limite_credito_chk',
    );

    await esperarErrorDeRestriccion(
      db.insert(schema.cliente).values({
        tipoPersona: 'natural',
        nombres: 'Plazo',
        apellidos: 'Negativo',
        diasPlazo: -1,
      }),
      'cliente_dias_plazo_chk',
    );
  }, 60_000);
});
