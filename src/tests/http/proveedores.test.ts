import { describe, expect, it } from 'vitest';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ActualizarProveedor } from '../../application/use-cases/proveedor/ActualizarProveedor';
import { CrearProveedor } from '../../application/use-cases/proveedor/CrearProveedor';
import { HomologarCuentaProveedor } from '../../application/use-cases/proveedor/HomologarCuentaProveedor';
import { ListarProveedores } from '../../application/use-cases/proveedor/ListarProveedores';
import { ObtenerProveedor } from '../../application/use-cases/proveedor/ObtenerProveedor';
import { Proveedor } from '../../domain/entities/Proveedor';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';
import { FakeAuditRepository, FakePermissionRepository, FakeProveedorRepository } from '../support/fakes';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const SIN_PERMISO = '22222222-2222-4222-8222-222222222222';
const BANCO = '22222222-2222-4222-8222-222222222222';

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
  const repo = new FakeProveedorRepository();
  const auditoria = new FakeAuditRepository();
  const guard = new PermissionGuard(new FakePermissionRepository(permisos));

  const app = buildServer({
    config,
    health: { ping: async () => undefined },
    storage: storageStub,
    proveedores: {
      crear: new CrearProveedor(repo, auditoria, guard),
      actualizar: new ActualizarProveedor(repo, auditoria, guard),
      homologarCuenta: new HomologarCuentaProveedor(repo, auditoria, guard),
      obtener: new ObtenerProveedor(repo),
      listar: new ListarProveedores(repo),
    },
  });

  return { app, repo, auditoria };
}

function sembrar(repo: FakeProveedorRepository, homologada = false): Proveedor {
  const proveedor = Proveedor.crear({
    tipoPersona: 'juridica',
    razonSocial: 'Insumos del Norte, S.A. de C.V.',
    nit: '0614-050707-104-8',
    cuentasBancarias: [
      {
        bancoId: BANCO,
        tipoCuenta: 'corriente',
        numeroCuenta: '000123456',
        titular: 'Insumos del Norte, S.A. de C.V.',
        esPrincipal: true,
        homologada,
      },
    ],
  });
  repo.items.set(proveedor.id, proveedor);
  return proveedor;
}

const BASE = {
  tipoPersona: 'juridica',
  razonSocial: 'Insumos del Norte, S.A. de C.V.',
};

const CUENTA = {
  bancoId: BANCO,
  tipoCuenta: 'corriente',
  numeroCuenta: '000123456',
  titular: 'Insumos del Norte, S.A. de C.V.',
  esPrincipal: true,
};

describe('rutas HTTP de proveedores', () => {
  it('POST /proveedores crea con permisos y normaliza identificadores', async () => {
    const { app, auditoria } = crearApp(['proveedor.crear', 'proveedor.cuenta.aprobar']);

    const response = await app.inject({
      method: 'POST',
      url: '/proveedores',
      headers: { 'x-usuario-id': USUARIO },
      payload: { ...BASE, nit: '0614-050707-104-8', cuentasBancarias: [CUENTA] },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      tipoPersona: 'juridica',
      nit: '06140507071048',
      estado: 'activo',
      createdBy: USUARIO,
    });
    expect(response.json().cuentasBancarias[0]).toMatchObject({
      numeroCuenta: '000123456',
      homologada: false,
    });
    expect(auditoria.entries).toHaveLength(1);

    await app.close();
  });

  it('POST /proveedores exige el encabezado x-usuario-id', async () => {
    const { app } = crearApp(['proveedor.crear']);

    const response = await app.inject({ method: 'POST', url: '/proveedores', payload: BASE });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ error: 'no_autenticado' });

    await app.close();
  });

  it('POST /proveedores exige proveedor.cuenta.aprobar para cuentas', async () => {
    const { app } = crearApp(['proveedor.crear']);

    const response = await app.inject({
      method: 'POST',
      url: '/proveedores',
      headers: { 'x-usuario-id': USUARIO },
      payload: { ...BASE, cuentasBancarias: [CUENTA] },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      error: 'prohibido',
      permiso: 'proveedor.cuenta.aprobar',
    });

    await app.close();
  });

  it('POST /proveedores deniega sin proveedor.crear', async () => {
    const { app } = crearApp([]);

    const response = await app.inject({
      method: 'POST',
      url: '/proveedores',
      headers: { 'x-usuario-id': SIN_PERMISO },
      payload: BASE,
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'prohibido', permiso: 'proveedor.crear' });

    await app.close();
  });

  it('POST /proveedores responde 409 ante un NIT duplicado', async () => {
    const { app, repo } = crearApp(['proveedor.crear']);
    repo.errorCrear = Object.assign(new Error('Failed query'), {
      cause: { constraint_name: 'proveedor_nit_uq' },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/proveedores',
      headers: { 'x-usuario-id': USUARIO },
      payload: { ...BASE, nit: '0614-050707-104-8' },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      error: 'conflicto',
      mensaje: 'Identificador fiscal duplicado',
    });

    await app.close();
  });

  it('PATCH /proveedores/:id edita datos generales con proveedor.crear', async () => {
    const { app, repo } = crearApp(['proveedor.crear']);
    const proveedor = sembrar(repo);

    const response = await app.inject({
      method: 'PATCH',
      url: `/proveedores/${proveedor.id}`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { diasPlazo: 45 },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ diasPlazo: 45 });

    await app.close();
  });

  it('PATCH /proveedores/:id exige proveedor.cuenta.aprobar para cuentas', async () => {
    const ventas = crearApp(['proveedor.crear']);
    const proveedor = sembrar(ventas.repo);
    const cuenta = proveedor.cuentasBancarias[0]!;

    const denegado = await ventas.app.inject({
      method: 'PATCH',
      url: `/proveedores/${proveedor.id}`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { cuentasBancarias: [{ id: cuenta.id, ...CUENTA, numeroCuenta: '000999999' }] },
    });
    expect(denegado.statusCode).toBe(403);
    expect(denegado.json()).toMatchObject({ permiso: 'proveedor.cuenta.aprobar' });
    await ventas.app.close();

    const tesoreria = crearApp(['proveedor.crear', 'proveedor.cuenta.aprobar']);
    const proveedor2 = sembrar(tesoreria.repo, true);
    const cuenta2 = proveedor2.cuentasBancarias[0]!;

    const aprobado = await tesoreria.app.inject({
      method: 'PATCH',
      url: `/proveedores/${proveedor2.id}`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { cuentasBancarias: [{ id: cuenta2.id, ...CUENTA, numeroCuenta: '000999999' }] },
    });
    expect(aprobado.statusCode).toBe(200);
    expect(aprobado.json().cuentasBancarias[0]).toMatchObject({
      numeroCuenta: '000999999',
      homologada: false,
    });
    await tesoreria.app.close();
  });

  it('PATCH /proveedores/:id/cuentas/:cuentaId/homologar homologa con permiso', async () => {
    const { app, repo } = crearApp(['proveedor.cuenta.aprobar']);
    const proveedor = sembrar(repo);
    const cuenta = proveedor.cuentasBancarias[0]!;

    const response = await app.inject({
      method: 'PATCH',
      url: `/proveedores/${proveedor.id}/cuentas/${cuenta.id}/homologar`,
      headers: { 'x-usuario-id': USUARIO },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().cuentasBancarias[0]).toMatchObject({ homologada: true });

    await app.close();
  });

  it('GET /proveedores y GET /proveedores/:id consultan, y 404 si no existe', async () => {
    const { app, repo } = crearApp([]);
    const proveedor = sembrar(repo);

    const listado = await app.inject({ method: 'GET', url: '/proveedores' });
    expect(listado.statusCode).toBe(200);
    expect(listado.json()).toHaveLength(1);

    const detalle = await app.inject({ method: 'GET', url: `/proveedores/${proveedor.id}` });
    expect(detalle.statusCode).toBe(200);
    expect(detalle.json()).toMatchObject({ id: proveedor.id });

    const inexistente = await app.inject({
      method: 'GET',
      url: '/proveedores/00000000-0000-4000-8000-000000000000',
    });
    expect(inexistente.statusCode).toBe(404);

    await app.close();
  });
});
