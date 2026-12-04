import { describe, expect, it } from 'vitest';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ActualizarCliente } from '../../application/use-cases/cliente/ActualizarCliente';
import { CambiarEstadoCliente } from '../../application/use-cases/cliente/CambiarEstadoCliente';
import { CrearCliente } from '../../application/use-cases/cliente/CrearCliente';
import { ListarClientes } from '../../application/use-cases/cliente/ListarClientes';
import { ObtenerCliente } from '../../application/use-cases/cliente/ObtenerCliente';
import { Cliente } from '../../domain/entities/Cliente';
import { Money } from '../../domain/value-objects/Money';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';
import {
  FakeAuditRepository,
  FakeClienteRepository,
  FakePermissionRepository,
} from '../support/fakes';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const SIN_PERMISO = '22222222-2222-4222-8222-222222222222';

const config = loadConfig({
  DATABASE_URL: 'postgresql://app_user:app_password@localhost:5432/tienda_alcidez',
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
} as NodeJS.ProcessEnv);

const storageStub: FileStoragePort = {
  put: async () => undefined,
  get: async () => Buffer.from(''),
  getDownloadUrl: async () => '/files/x',
  delete: async () => undefined,
};

function crearApp(permisos: readonly string[]) {
  const repo = new FakeClienteRepository();
  const auditoria = new FakeAuditRepository();
  const guard = new PermissionGuard(new FakePermissionRepository(permisos));

  const app = buildServer({
    config,
    health: { ping: async () => undefined },
    storage: storageStub,
    clientes: {
      crear: new CrearCliente(repo, auditoria, guard),
      actualizar: new ActualizarCliente(repo, auditoria, guard),
      cambiarEstado: new CambiarEstadoCliente(repo, auditoria, guard),
      obtener: new ObtenerCliente(repo),
      listar: new ListarClientes(repo),
    },
  });

  return { app, repo, auditoria };
}

function sembrar(repo: FakeClienteRepository): Cliente {
  const cliente = Cliente.crear({
    tipoPersona: 'natural',
    nombres: 'Ana',
    apellidos: 'Pérez',
    nit: '0614-050707-104-8',
    limiteCredito: Money.fromDecimalString('250.00'),
    diasPlazo: 30,
  });
  repo.items.set(cliente.id, cliente);
  return cliente;
}

const BASE = {
  tipoPersona: 'natural',
  nombres: 'Ana',
  apellidos: 'Pérez',
};

describe('rutas HTTP de clientes', () => {
  it('POST /clientes crea con permiso y normaliza identificadores', async () => {
    const { app, auditoria } = crearApp(['cliente.crear']);

    const response = await app.inject({
      method: 'POST',
      url: '/clientes',
      headers: { 'x-usuario-id': USUARIO },
      payload: { ...BASE, nit: '0614-050707-104-8', limiteCredito: '250.00' },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      tipoPersona: 'natural',
      nit: '06140507071048',
      limiteCredito: '250.00',
      estado: 'activo',
      createdBy: USUARIO,
    });
    expect(auditoria.entries).toHaveLength(1);

    await app.close();
  });

  it('POST /clientes exige el encabezado x-usuario-id', async () => {
    const { app } = crearApp(['cliente.crear']);

    const response = await app.inject({ method: 'POST', url: '/clientes', payload: BASE });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ error: 'no_autenticado' });

    await app.close();
  });

  it('POST /clientes deniega sin cliente.crear', async () => {
    const { app } = crearApp([]);

    const response = await app.inject({
      method: 'POST',
      url: '/clientes',
      headers: { 'x-usuario-id': SIN_PERMISO },
      payload: BASE,
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'prohibido', permiso: 'cliente.crear' });

    await app.close();
  });

  it('POST /clientes valida el cuerpo con Zod y las reglas de dominio', async () => {
    const { app } = crearApp(['cliente.crear']);

    const sinTipo = await app.inject({
      method: 'POST',
      url: '/clientes',
      headers: { 'x-usuario-id': USUARIO },
      payload: { nombres: 'Ana', apellidos: 'Pérez' },
    });
    expect(sinTipo.statusCode).toBe(400);
    expect(sinTipo.json()).toMatchObject({ error: 'validacion' });

    const juridicaSinRazon = await app.inject({
      method: 'POST',
      url: '/clientes',
      headers: { 'x-usuario-id': USUARIO },
      payload: { tipoPersona: 'juridica' },
    });
    expect(juridicaSinRazon.statusCode).toBe(400);
    expect(juridicaSinRazon.json()).toMatchObject({ error: 'validacion' });

    await app.close();
  });

  it('POST /clientes responde 409 ante un identificador fiscal duplicado', async () => {
    const { app, repo } = crearApp(['cliente.crear']);
    repo.errorCrear = Object.assign(new Error('Failed query'), {
      cause: { constraint_name: 'cliente_nit_uq' },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/clientes',
      headers: { 'x-usuario-id': USUARIO },
      payload: { ...BASE, nit: '0614-050707-104-8' },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: 'conflicto' });

    await app.close();
  });

  it('PATCH /clientes/:id edita datos generales con cliente.crear', async () => {
    const { app, repo } = crearApp(['cliente.crear']);
    const cliente = sembrar(repo);

    const response = await app.inject({
      method: 'PATCH',
      url: `/clientes/${cliente.id}`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { nombreComercial: 'Almacén Ana' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ nombreComercial: 'Almacén Ana' });

    await app.close();
  });

  it('PATCH /clientes/:id exige cliente.credito.aprobar para el crédito', async () => {
    const ventas = crearApp(['cliente.crear']);
    const cliente = sembrar(ventas.repo);

    const denegado = await ventas.app.inject({
      method: 'PATCH',
      url: `/clientes/${cliente.id}`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { limiteCredito: '500.00' },
    });
    expect(denegado.statusCode).toBe(403);
    expect(denegado.json()).toMatchObject({ permiso: 'cliente.credito.aprobar' });
    await ventas.app.close();

    const finanzas = crearApp(['cliente.credito.aprobar']);
    const cliente2 = sembrar(finanzas.repo);

    const aprobado = await finanzas.app.inject({
      method: 'PATCH',
      url: `/clientes/${cliente2.id}`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { limiteCredito: '500.00', diasPlazo: 60 },
    });
    expect(aprobado.statusCode).toBe(200);
    expect(aprobado.json()).toMatchObject({ limiteCredito: '500.00', diasPlazo: 60 });
    await finanzas.app.close();
  });

  it('PATCH /clientes/:id/estado cambia el estado con permiso de crédito', async () => {
    const { app, repo } = crearApp(['cliente.credito.aprobar']);
    const cliente = sembrar(repo);

    const response = await app.inject({
      method: 'PATCH',
      url: `/clientes/${cliente.id}/estado`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { estado: 'suspendido' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ estado: 'suspendido' });

    await app.close();
  });

  it('GET /clientes y GET /clientes/:id consultan, y 404 si no existe', async () => {
    const { app, repo } = crearApp([]);
    const cliente = sembrar(repo);

    const listado = await app.inject({ method: 'GET', url: '/clientes' });
    expect(listado.statusCode).toBe(200);
    expect(listado.json()).toHaveLength(1);

    const detalle = await app.inject({ method: 'GET', url: `/clientes/${cliente.id}` });
    expect(detalle.statusCode).toBe(200);
    expect(detalle.json()).toMatchObject({ id: cliente.id });

    const inexistente = await app.inject({
      method: 'GET',
      url: '/clientes/00000000-0000-4000-8000-000000000000',
    });
    expect(inexistente.statusCode).toBe(404);

    await app.close();
  });
});
