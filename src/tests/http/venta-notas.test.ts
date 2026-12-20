import { describe, expect, it } from 'vitest';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import type { EmitirVentaNotaInput, VentaNotaRecord, VentaNotaRepositoryPort } from '../../application/ports/VentaNotaRepositoryPort';
import { EmitirVentaNota } from '../../application/use-cases/venta-nota/EmitirVentaNota';
import { ListarVentaNotasPorFactura } from '../../application/use-cases/venta-nota/ListarVentaNotasPorFactura';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const FACTURA = '22222222-2222-4222-8222-222222222222';
const SERIE = '33333333-3333-4333-8333-333333333333';
const ITEM = '44444444-4444-4444-8444-444444444444';
const NOTA = '55555555-5555-4555-8555-555555555555';

class FakeNotaRepository implements VentaNotaRepositoryPort {
  readonly emitidos: EmitirVentaNotaInput[] = [];
  readonly consultados: string[] = [];

  async emitir(input: EmitirVentaNotaInput): Promise<VentaNotaRecord> {
    this.emitidos.push(input);
    return {
      id: NOTA, tipo: input.tipo, clienteId: input.clienteId, facturaId: input.facturaId,
      serieId: input.serieId, numeroCorrelativo: 1, numeroControl: 'NC-00000001',
      fechaEmision: input.fechaEmision, monedaCodigo: input.monedaCodigo ?? 'USD',
      estado: 'emitida', motivo: input.motivo ?? null, subtotal: '10.00', impuestoTotal: '0.00', total: '10.00',
    };
  }

  async listarPorFactura(facturaId: string): Promise<VentaNotaRecord[]> {
    this.consultados.push(facturaId);
    return [];
  }
}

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

function crearApp() {
  const repo = new FakeNotaRepository();
  const app = buildServer({
    config,
    health: { ping: async () => undefined },
    storage: storageStub,
    ventaNotas: {
      emitir: new EmitirVentaNota(repo),
      listarPorFactura: new ListarVentaNotasPorFactura(repo),
    },
  });
  return { app, repo };
}

function payload() {
  return {
    tipo: 'nota_credito',
    clienteId: USUARIO,
    facturaId: FACTURA,
    serieId: SERIE,
    fechaEmision: '2026-12-20',
    motivo: 'Devolución',
    detalles: [{ itemId: ITEM, cantidad: '1', precioUnitario: '10.0000' }],
  };
}

describe('rutas HTTP de notas de venta', () => {
  it('POST requiere actor', async () => {
    const { app } = crearApp();
    const res = await app.inject({ method: 'POST', url: '/ventas/notas', payload: payload() });
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it('POST rechaza nota sin líneas', async () => {
    const { app } = crearApp();
    const res = await app.inject({
      method: 'POST', url: '/ventas/notas',
      headers: { 'x-usuario-id': USUARIO },
      payload: { ...payload(), detalles: [] },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('POST emite nota y registra al actor', async () => {
    const { app, repo } = crearApp();
    const res = await app.inject({
      method: 'POST', url: '/ventas/notas',
      headers: { 'x-usuario-id': USUARIO },
      payload: payload(),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ id: NOTA, tipo: 'nota_credito', numeroControl: 'NC-00000001', total: '10.00' });
    expect(repo.emitidos[0]?.actorId).toBe(USUARIO);
    await app.close();
  });

  it('GET exige facturaId y lista las notas de esa factura', async () => {
    const { app, repo } = crearApp();
    const invalida = await app.inject({ method: 'GET', url: '/ventas/notas', headers: { 'x-usuario-id': USUARIO } });
    expect(invalida.statusCode).toBe(400);

    const res = await app.inject({ method: 'GET', url: `/ventas/notas?facturaId=${FACTURA}`, headers: { 'x-usuario-id': USUARIO } });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
    expect(repo.consultados).toEqual([FACTURA]);
    await app.close();
  });
});
