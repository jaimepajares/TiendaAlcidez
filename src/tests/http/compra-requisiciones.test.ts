import { describe, expect, it } from 'vitest';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ActualizarCompraRequisicion } from '../../application/use-cases/compra-requisicion/ActualizarCompraRequisicion';
import { AnularCompraRequisicion } from '../../application/use-cases/compra-requisicion/AnularCompraRequisicion';
import { AprobarCompraRequisicion } from '../../application/use-cases/compra-requisicion/AprobarCompraRequisicion';
import { CrearCompraRequisicion } from '../../application/use-cases/compra-requisicion/CrearCompraRequisicion';
import { ListarCompraRequisiciones } from '../../application/use-cases/compra-requisicion/ListarCompraRequisiciones';
import { ObtenerCompraRequisicion } from '../../application/use-cases/compra-requisicion/ObtenerCompraRequisicion';
import { CompraRequisicion } from '../../domain/entities/CompraRequisicion';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';
import {
  FakeAuditRepository,
  FakeCompraRequisicionRepository,
  FakePermissionRepository,
} from '../support/fakes';

const USUARIO = '11111111-1111-4111-8111-111111111111';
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
  const repo = new FakeCompraRequisicionRepository();
  const auditoria = new FakeAuditRepository();
  const guard = new PermissionGuard(new FakePermissionRepository(permisos));
  const app = buildServer({
    config,
    health: { ping: async () => undefined },
    storage: storageStub,
    compraRequisiciones: {
      crear: new CrearCompraRequisicion(repo, auditoria, guard),
      actualizar: new ActualizarCompraRequisicion(repo, auditoria, guard),
      aprobar: new AprobarCompraRequisicion(repo, auditoria, guard),
      anular: new AnularCompraRequisicion(repo, auditoria, guard),
      obtener: new ObtenerCompraRequisicion(repo),
      listar: new ListarCompraRequisiciones(repo),
    },
  });
  return { app, repo, auditoria };
}

const BASE = {
  fecha: '2026-12-06',
  observaciones: 'Req prueba',
  detalles: [{ itemId: '11111111-1111-4111-8111-111111111111', cantidad: '5' }],
};

function sembrar(repo: FakeCompraRequisicionRepository) {
  const req = CompraRequisicion.crear({
    fecha: '2026-12-06',
    detalles: [{ itemId: '11111111-1111-4111-8111-111111111111', cantidad: '2' }],
  });
  repo.items.set(req.id, req);
  return req;
}

describe('rutas HTTP de requisiciones de compra', () => {
  it('POST crea con permiso compra.requisicion.crear', async () => {
    const { app } = crearApp(['compra.requisicion.crear']);
    const res = await app.inject({
      method: 'POST',
      url: '/compras/requisiciones',
      headers: { 'x-usuario-id': USUARIO },
      payload: BASE,
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ estado: 'borrador', observaciones: 'Req prueba' });
    expect(res.json().detalles).toHaveLength(1);
    await app.close();
  });

  it('POST deniega sin permiso', async () => {
    const { app } = crearApp([]);
    const res = await app.inject({
      method: 'POST',
      url: '/compras/requisiciones',
      headers: { 'x-usuario-id': USUARIO },
      payload: BASE,
    });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ permiso: 'compra.requisicion.crear' });
    await app.close();
  });

  it('POST valida cuerpo', async () => {
    const { app } = crearApp(['compra.requisicion.crear']);
    const res = await app.inject({
      method: 'POST',
      url: '/compras/requisiciones',
      headers: { 'x-usuario-id': USUARIO },
      payload: { fecha: '2026-12-06', detalles: [] },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('PATCH edita borrador con permiso de crear', async () => {
    const { app, repo } = crearApp(['compra.requisicion.crear']);
    const req = sembrar(repo);
    const res = await app.inject({
      method: 'PATCH',
      url: `/compras/requisiciones/${req.id}`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { observaciones: 'Editada' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ observaciones: 'Editada' });
    await app.close();
  });

  it('POST /aprobar exige compra.requisicion.aprobar', async () => {
    const denegado = crearApp(['compra.requisicion.crear']);
    const req = sembrar(denegado.repo);
    const res = await denegado.app.inject({
      method: 'POST',
      url: `/compras/requisiciones/${req.id}/aprobar`,
      headers: { 'x-usuario-id': USUARIO },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ permiso: 'compra.requisicion.aprobar' });
    await denegado.app.close();

    const ok = crearApp(['compra.requisicion.aprobar']);
    const req2 = sembrar(ok.repo);
    const res2 = await ok.app.inject({
      method: 'POST',
      url: `/compras/requisiciones/${req2.id}/aprobar`,
      headers: { 'x-usuario-id': USUARIO },
    });
    expect(res2.statusCode).toBe(200);
    expect(res2.json()).toMatchObject({ estado: 'aprobado' });
    await ok.app.close();
  });

  it('POST /anular anula con permiso de aprobar', async () => {
    const { app, repo } = crearApp(['compra.requisicion.aprobar']);
    const req = sembrar(repo);
    const res = await app.inject({
      method: 'POST',
      url: `/compras/requisiciones/${req.id}/anular`,
      headers: { 'x-usuario-id': USUARIO },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ estado: 'anulado' });
    await app.close();
  });

  it('GET lista y detalle', async () => {
    const { app, repo } = crearApp([]);
    const req = sembrar(repo);
    const lista = await app.inject({ method: 'GET', url: '/compras/requisiciones' });
    expect(lista.statusCode).toBe(200);
    expect(lista.json()).toHaveLength(1);
    const det = await app.inject({ method: 'GET', url: `/compras/requisiciones/${req.id}` });
    expect(det.statusCode).toBe(200);
    expect(det.json()).toMatchObject({ id: req.id });
    await app.close();
  });
});
