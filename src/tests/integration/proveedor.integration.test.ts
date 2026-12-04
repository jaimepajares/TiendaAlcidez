import { eq } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Proveedor } from '../../domain/entities/Proveedor';
import { AesGcmCrypto } from '../../infrastructure/crypto/AesGcmCrypto';
import { DrizzleProveedorRepository } from '../../infrastructure/persistence/repositories/DrizzleProveedorRepository';
import * as schema from '../../infrastructure/persistence/schema';
import { seedCatalogs } from '../../infrastructure/persistence/seeds/seed-catalogs';

/**
 * Integración real contra PostgreSQL. Requiere `TEST_DATABASE_URL` apuntando a
 * una base DEDICADA (se trunca `proveedor` al iniciar). Si la variable no está
 * definida, la suite se omite.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const NIT_VALIDO = '0614-050707-104-8';
const NIT_ALTERNATIVO = '0614-050707-010-2';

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

describe.skipIf(!testDatabaseUrl)('proveedores contra PostgreSQL real', () => {
  let client: ReturnType<typeof postgres> | undefined;
  let db: PostgresJsDatabase<typeof schema>;
  let repository: DrizzleProveedorRepository;
  let bancoId: string;
  let municipioId: string;
  let categoriaProveedorId: string;

  beforeAll(async () => {
    const connection = postgres(testDatabaseUrl!, { max: 1 });
    client = connection;
    db = drizzle(connection, { schema });
    repository = new DrizzleProveedorRepository(
      db,
      new AesGcmCrypto('clave-de-prueba-suficientemente-larga'),
    );

    await migrate(db, { migrationsFolder: 'drizzle' });
    await connection`truncate table proveedor restart identity cascade`;
    await seedCatalogs(db);

    const [banco] = await db.select({ id: schema.banco.id }).from(schema.banco).limit(1);
    const [municipio] = await db
      .select({ id: schema.municipio.id })
      .from(schema.municipio)
      .limit(1);
    const [categoria] = await db
      .select({ id: schema.categoriaProveedor.id })
      .from(schema.categoriaProveedor)
      .limit(1);

    if (!banco || !municipio || !categoria) {
      throw new Error('Los catálogos base no se sembraron');
    }

    bancoId = banco.id;
    municipioId = municipio.id;
    categoriaProveedorId = categoria.id;
  }, 180_000);

  afterAll(async () => {
    await client?.end({ timeout: 5 });
  });

  it('da de alta el agregado completo, lo consulta, lista y edita', async () => {
    const actorId = crypto.randomUUID();

    const creado = await repository.crear(
      Proveedor.crear({
        tipoPersona: 'juridica',
        razonSocial: 'Insumos del Norte, S.A. de C.V.',
        nit: NIT_VALIDO,
        nrc: '01234567',
        esAgenteRetencion: true,
        categoriaProveedorId,
        tipoPagoPreferido: 'credito',
        diasPlazo: 45,
        monedaCodigo: 'USD',
        createdBy: actorId,
        contactos: [
          {
            tipoContacto: 'compras',
            nombre: 'Marta Ruiz',
            cargo: 'Jefa de compras',
            telefono: '2222-3333',
            email: 'marta@insumos.test',
            esPrincipal: true,
          },
        ],
        direcciones: [
          {
            tipoDireccion: 'fiscal',
            linea1: 'Calle Principal 1',
            municipioId,
            esPrincipal: true,
          },
        ],
        cuentasBancarias: [
          {
            bancoId,
            tipoCuenta: 'corriente',
            numeroCuenta: '000123456',
            titular: 'Insumos del Norte, S.A. de C.V.',
            esPrincipal: true,
          },
        ],
      }),
    );

    expect(creado.id).toBeTruthy();
    expect(creado.nit?.valor).toBe('06140507071048');
    expect(creado.createdBy).toBe(actorId);
    expect(creado.contactos).toHaveLength(1);
    expect(creado.direcciones).toHaveLength(1);
    expect(creado.cuentasBancarias).toHaveLength(1);
    expect(creado.cuentasBancarias[0]?.homologada).toBe(false);

    const encontrado = await repository.buscarPorId(creado.id);
    expect(encontrado).not.toBeNull();
    expect(encontrado!.contactos[0]?.nombre).toBe('Marta Ruiz');
    expect(encontrado!.direcciones[0]?.municipioId).toBe(municipioId);
    expect(encontrado!.cuentasBancarias[0]?.monedaCodigo).toBe('USD');
    expect(encontrado!.cuentasBancarias[0]?.numeroCuenta).toBe('000123456');

    // El número de cuenta se guarda cifrado (T8); la API ve el texto plano.
    const [filaCuenta] = await db
      .select()
      .from(schema.proveedorCuentaBanco)
      .where(eq(schema.proveedorCuentaBanco.proveedorId, creado.id));
    expect(filaCuenta?.numeroCuenta).toMatch(/^v1\./);
    expect(filaCuenta?.numeroCuenta).not.toBe('000123456');

    const todos = await repository.listar();
    expect(todos.map((proveedor) => proveedor.id)).toContain(creado.id);

    const contactoExistente = creado.contactos[0]!;
    const actualizado = await repository.actualizar(
      creado.actualizar({
        estado: 'bloqueado',
        diasPlazo: 60,
        updatedBy: actorId,
        direcciones: [],
        contactos: [
          {
            id: contactoExistente.id,
            tipoContacto: 'pagos',
            nombre: 'Marta Ruiz',
            esPrincipal: true,
          },
          { tipoContacto: 'soporte', nombre: 'Mesa de ayuda' },
        ],
      }),
    );

    expect(actualizado.id).toBe(creado.id);
    expect(actualizado.createdAt.getTime()).toBe(creado.createdAt.getTime());
    expect(actualizado.estado).toBe('bloqueado');
    expect(actualizado.diasPlazo.valor).toBe(60);
    expect(actualizado.contactos).toHaveLength(2);
    expect(actualizado.contactos.find((c) => c.id === contactoExistente.id)?.tipoContacto).toBe(
      'pagos',
    );
    expect(actualizado.direcciones).toHaveLength(0);
  }, 60_000);

  it('rechaza NIT y NRC duplicados y permite nulos repetidos', async () => {
    await repository.crear(
      Proveedor.crear({
        tipoPersona: 'juridica',
        razonSocial: 'Duplicada, S.A. de C.V.',
        nit: NIT_ALTERNATIVO,
        nrc: '09999999',
      }),
    );

    await esperarErrorDeRestriccion(
      repository.crear(
        Proveedor.crear({
          tipoPersona: 'natural',
          nombres: 'Otro',
          apellidos: 'Proveedor',
          nit: NIT_ALTERNATIVO,
        }),
      ),
      'proveedor_nit_uq',
    );

    await esperarErrorDeRestriccion(
      repository.crear(
        Proveedor.crear({
          tipoPersona: 'natural',
          nombres: 'Otro',
          apellidos: 'Proveedor',
          nrc: '09999999',
        }),
      ),
      'proveedor_nrc_uq',
    );

    const sinNitA = await repository.crear(
      Proveedor.crear({ tipoPersona: 'natural', nombres: 'Sin', apellidos: 'Nit A' }),
    );
    const sinNitB = await repository.crear(
      Proveedor.crear({ tipoPersona: 'natural', nombres: 'Sin', apellidos: 'Nit B' }),
    );

    expect(sinNitA.nit).toBeNull();
    expect(sinNitB.nit).toBeNull();
  }, 60_000);

  it('aplica en la base los checks de persona, plazo y principales', async () => {
    await esperarErrorDeRestriccion(
      db.insert(schema.proveedor).values({
        tipoPersona: 'juridica',
        nombres: 'Sin',
        apellidos: 'Razón social',
        monedaCodigo: 'USD',
      }),
      'proveedor_persona_chk',
    );

    await esperarErrorDeRestriccion(
      db.insert(schema.proveedor).values({
        tipoPersona: 'natural',
        nombres: 'Plazo',
        apellidos: 'Negativo',
        diasPlazo: -1,
        monedaCodigo: 'USD',
      }),
      'proveedor_dias_plazo_chk',
    );

    const proveedor = await repository.crear(
      Proveedor.crear({ tipoPersona: 'natural', nombres: 'Base', apellidos: 'Principal' }),
    );

    await db.insert(schema.proveedorContacto).values({
      proveedorId: proveedor.id,
      tipoContacto: 'compras',
      nombre: 'Uno',
      esPrincipal: true,
    });

    await esperarErrorDeRestriccion(
      db.insert(schema.proveedorContacto).values({
        proveedorId: proveedor.id,
        tipoContacto: 'pagos',
        nombre: 'Dos',
        esPrincipal: true,
      }),
      'proveedor_contacto_principal_uq',
    );

    await db.insert(schema.proveedorCuentaBanco).values({
      proveedorId: proveedor.id,
      bancoId,
      tipoCuenta: 'ahorro',
      numeroCuenta: '555-1',
      titular: 'Base Principal',
      monedaCodigo: 'USD',
    });

    await esperarErrorDeRestriccion(
      db.insert(schema.proveedorCuentaBanco).values({
        proveedorId: proveedor.id,
        bancoId,
        tipoCuenta: 'corriente',
        numeroCuenta: '555-1',
        titular: 'Base Principal',
        monedaCodigo: 'USD',
      }),
      'proveedor_cuenta_banco_uq',
    );

    const filas = await db
      .select()
      .from(schema.proveedor)
      .where(eq(schema.proveedor.id, proveedor.id));
    expect(filas).toHaveLength(1);
  }, 60_000);
});
