import { describe, expect, it } from 'vitest';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import type { DteDocumentoInput, DtePort, DteResultado } from '../../application/ports/DtePort';
import type { DteTransmisionRecord, DteTransmisionRepositoryPort, RegistrarDteTransmisionInput } from '../../application/ports/DteTransmisionRepositoryPort';
import type { CrearVentaSerieInput, EmitirVentaFacturaInput, VentaFacturaRepositoryPort, VentaSerieRecord } from '../../application/ports/VentaFacturaRepositoryPort';
import { ListarDtePorDocumento } from '../../application/use-cases/dte/ListarDtePorDocumento';
import { TransmitirDte } from '../../application/use-cases/dte/TransmitirDte';
import { VentaFactura } from '../../domain/entities/VentaFactura';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const FACTURA = '22222222-2222-4222-8222-222222222222';
const SERIE = '33333333-3333-4333-8333-333333333333';
const ITEM = '44444444-4444-4444-8444-444444444444';
const TRANSMISION = '55555555-5555-4555-8555-555555555555';

class FakeFacturaRepository implements VentaFacturaRepositoryPort {
  readonly facturas = new Map<string, VentaFactura>();

  async crearSerie(_input: CrearVentaSerieInput): Promise<VentaSerieRecord> { throw new Error('no usado'); }
  async listarSeries(): Promise<VentaSerieRecord[]> { return []; }
  async emitir(_input: EmitirVentaFacturaInput): Promise<VentaFactura> { throw new Error('no usado'); }
  async buscarPorId(id: string): Promise<VentaFactura | null> { return this.facturas.get(id) ?? null; }
  async listar(): Promise<VentaFactura[]> { return [...this.facturas.values()]; }
  async anular(): Promise<VentaFactura> { throw new Error('no usado'); }
}

class FakeDtePort implements DtePort {
  readonly enviados: DteDocumentoInput[] = [];
  async transmitir(input: DteDocumentoInput): Promise<DteResultado> {
    this.enviados.push(input);
    return { estado: 'aceptado', codigoGeneracion: 'GEN-1', selloRecibido: 'SELLO-1', mensaje: 'Aceptado', respuesta: { ok: true } };
  }
}

class FakeTransmisionRepository implements DteTransmisionRepositoryPort {
  readonly registrados: RegistrarDteTransmisionInput[] = [];
  readonly consultas: { documentoTipo: string; documentoId: string }[] = [];

  async registrar(input: RegistrarDteTransmisionInput): Promise<DteTransmisionRecord> {
    this.registrados.push(input);
    return {
      id: TRANSMISION, documentoTipo: input.documentoTipo, documentoId: input.documentoId,
      estado: input.estado, intentos: 1, ultimoError: input.mensaje ?? null,
      codigoGeneracion: input.codigoGeneracion ?? null, selloRecibido: input.selloRecibido ?? null,
      respuesta: input.respuesta ?? null,
    };
  }

  async listarPorDocumento(documentoTipo: string, documentoId: string): Promise<DteTransmisionRecord[]> {
    this.consultas.push({ documentoTipo, documentoId });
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
  const facturas = new FakeFacturaRepository();
  const dte = new FakeDtePort();
  const transmisiones = new FakeTransmisionRepository();
  facturas.facturas.set(FACTURA, VentaFactura.emitir({
    id: FACTURA, clienteId: USUARIO, serieId: SERIE, tipoDte: 'ccf',
    numeroCorrelativo: 7, numeroControl: 'CCF-00000007', fechaEmision: '2026-12-20',
    detalles: [{ itemId: ITEM, cantidad: '1', precioUnitario: '10.0000' }],
  }));
  const app = buildServer({
    config,
    health: { ping: async () => undefined },
    storage: storageStub,
    dte: {
      transmitir: new TransmitirDte(dte, transmisiones, facturas),
      listarPorDocumento: new ListarDtePorDocumento(transmisiones),
    },
  });
  return { app, dte, transmisiones };
}

const payload = { documentoTipo: 'venta_factura', documentoId: FACTURA };

describe('rutas HTTP de transmisión DTE', () => {
  it('POST requiere actor', async () => {
    const { app } = crearApp();
    const res = await app.inject({ method: 'POST', url: '/dte/transmisiones', payload });
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it('POST rechaza tipo de documento no soportado', async () => {
    const { app } = crearApp();
    const res = await app.inject({
      method: 'POST', url: '/dte/transmisiones',
      headers: { 'x-usuario-id': USUARIO },
      payload: { ...payload, documentoTipo: 'venta_nota' },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('POST transmite la factura y registra el resultado', async () => {
    const { app, dte, transmisiones } = crearApp();
    const res = await app.inject({
      method: 'POST', url: '/dte/transmisiones',
      headers: { 'x-usuario-id': USUARIO },
      payload,
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ estado: 'aceptado', codigoGeneracion: 'GEN-1', selloRecibido: 'SELLO-1' });
    expect(dte.enviados[0]?.payload).toMatchObject({ numeroControl: 'CCF-00000007', total: '10.00' });
    expect(transmisiones.registrados[0]?.actorId).toBe(USUARIO);
    await app.close();
  });

  it('GET consulta las transmisiones por documento', async () => {
    const { app, transmisiones } = crearApp();
    const invalida = await app.inject({ method: 'GET', url: '/dte/transmisiones', headers: { 'x-usuario-id': USUARIO } });
    expect(invalida.statusCode).toBe(400);

    const res = await app.inject({
      method: 'GET', url: `/dte/transmisiones?documentoTipo=venta_factura&documentoId=${FACTURA}`,
      headers: { 'x-usuario-id': USUARIO },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
    expect(transmisiones.consultas).toEqual([{ documentoTipo: 'venta_factura', documentoId: FACTURA }]);
    await app.close();
  });
});
