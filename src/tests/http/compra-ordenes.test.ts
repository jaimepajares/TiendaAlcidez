import { describe, expect, it } from 'vitest';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ActualizarCompraOrden } from '../../application/use-cases/compra-orden/ActualizarCompraOrden';
import { AnularCompraOrden } from '../../application/use-cases/compra-orden/AnularCompraOrden';
import { AprobarCompraOrden } from '../../application/use-cases/compra-orden/AprobarCompraOrden';
import { CrearCompraOrden } from '../../application/use-cases/compra-orden/CrearCompraOrden';
import { ListarCompraOrdenes } from '../../application/use-cases/compra-orden/ListarCompraOrdenes';
import { ObtenerCompraOrden } from '../../application/use-cases/compra-orden/ObtenerCompraOrden';
import { CompraOrden } from '../../domain/entities/CompraOrden';
import { Proveedor } from '../../domain/entities/Proveedor';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';
import { FakeAuditRepository, FakeCompraOrdenRepository, FakePermissionRepository, FakeProveedorRepository } from '../support/fakes';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const config = loadConfig({
  DATABASE_URL: 'postgresql://app_user:app_password@localhost:5432/tienda_alcidez',
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
} as NodeJS.ProcessEnv);
const storageStub: FileStoragePort = { put: async () => undefined, get: async () => Buffer.from(''), getDownloadUrl: async () => '/files/x', delete: async () => undefined };

function crearApp(permisos: readonly string[]) {
  const repo = new FakeCompraOrdenRepository();
  const proveedores = new FakeProveedorRepository();
  const auditoria = new FakeAuditRepository();
  const guard = new PermissionGuard(new FakePermissionRepository(permisos));
  const app = buildServer({
    config,
    health: { ping: async () => undefined },
    storage: storageStub,
    compraOrdenes: {
      crear: new CrearCompraOrden(repo, proveedores, auditoria, guard),
      actualizar: new ActualizarCompraOrden(repo, proveedores, auditoria, guard),
      aprobar: new AprobarCompraOrden(repo, proveedores, auditoria, guard),
      anular: new AnularCompraOrden(repo, auditoria, guard),
      obtener: new ObtenerCompraOrden(repo),
      listar: new ListarCompraOrdenes(repo),
    },
  });
  return { app, repo, proveedores, auditoria };
}

function sembrarProveedor(repo: FakeProveedorRepository, estado: 'activo' | 'inactivo' | 'bloqueado' = 'activo') {
  const p = Proveedor.crear({ tipoPersona: 'juridica', razonSocial: 'Prov', monedaCodigo: 'USD', estado });
  repo.items.set(p.id, p);
  return p;
}

function body(proveedorId: string) {
  return {
    proveedorId,
    fecha: '2026-12-06',
    monedaCodigo: 'USD',
    detalles: [{ itemId: '22222222-2222-4222-8222-222222222222', cantidad: '2', precioUnitario: '10.0000', descuento: '1.00' }],
  };
}

describe('rutas HTTP de órdenes de compra', () => {
  it('POST crea OC con proveedor activo', async () => {
    const { app, proveedores } = crearApp(['compra.orden.crear']);
    const prov = sembrarProveedor(proveedores);
    const res = await app.inject({ method: 'POST', url: '/compras/ordenes', headers: { 'x-usuario-id': USUARIO }, payload: body(prov.id) });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ estado: 'borrador', total: '19.00' });
    await app.close();
  });

  it('RN-PROV-01: rechaza OC a proveedor inactivo/bloqueado', async () => {
    const { app, proveedores } = crearApp(['compra.orden.crear']);
    const prov = sembrarProveedor(proveedores, 'bloqueado');
    const res = await app.inject({ method: 'POST', url: '/compras/ordenes', headers: { 'x-usuario-id': USUARIO }, payload: body(prov.id) });
    expect(res.statusCode).toBe(400);
    expect(res.json().mensaje).toContain('RN-PROV-01');
    await app.close();
  });

  it('aprobar exige permiso y valida RN-PROV-01', async () => {
    const denegado = crearApp(['compra.orden.crear']);
    const prov = sembrarProveedor(denegado.proveedores);
    const orden = CompraOrden.crear({ proveedorId: prov.id, fecha: '2026-12-06', monedaCodigo: 'USD', detalles: [{ itemId: '22222222-2222-4222-8222-222222222222', cantidad: '1', precioUnitario: '5.0000' }] });
    denegado.repo.items.set(orden.id, orden);
    const r1 = await denegado.app.inject({ method: 'POST', url: `/compras/ordenes/${orden.id}/aprobar`, headers: { 'x-usuario-id': USUARIO } });
    expect(r1.statusCode).toBe(403);
    await denegado.app.close();

    const ctx = crearApp(['compra.orden.aprobar']);
    const prov2 = sembrarProveedor(ctx.proveedores, 'inactivo');
    const orden2 = CompraOrden.crear({ proveedorId: prov2.id, fecha: '2026-12-06', monedaCodigo: 'USD', detalles: [{ itemId: '22222222-2222-4222-8222-222222222222', cantidad: '1', precioUnitario: '5.0000' }] });
    ctx.repo.items.set(orden2.id, orden2);
    const r2 = await ctx.app.inject({ method: 'POST', url: `/compras/ordenes/${orden2.id}/aprobar`, headers: { 'x-usuario-id': USUARIO } });
    expect(r2.statusCode).toBe(400);
    expect(r2.json().mensaje).toContain('RN-PROV-01');
    await ctx.app.close();
  });

  it('no permite anular OC con documentos vinculados (inmutabilidad)', async () => {
    const { app, repo, proveedores } = crearApp(['compra.orden.aprobar']);
    const prov = sembrarProveedor(proveedores);
    const orden = CompraOrden.crear({ proveedorId: prov.id, fecha: '2026-12-06', monedaCodigo: 'USD', detalles: [{ itemId: '22222222-2222-4222-8222-222222222222', cantidad: '1', precioUnitario: '5.0000' }] });
    repo.items.set(orden.id, orden);
    repo.vinculados.add(orden.id);
    const res = await app.inject({ method: 'POST', url: `/compras/ordenes/${orden.id}/anular`, headers: { 'x-usuario-id': USUARIO } });
    expect(res.statusCode).toBe(400);
    expect(res.json().mensaje).toContain('vinculadas');
    await app.close();
  });
});
