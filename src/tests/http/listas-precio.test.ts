import { describe, expect, it } from 'vitest';
import type { CatalogRepositoryPort, ListaPrecioRecord } from '../../application/ports/CatalogRepositoryPort';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import type { ListaPrecioDetalleRecord, ListaPrecioDetalleRepositoryPort, UpsertListaPrecioDetalleInput } from '../../application/ports/ListaPrecioDetalleRepositoryPort';
import { BuscarListaPrecioDetalle } from '../../application/use-cases/lista-precio/BuscarListaPrecioDetalle';
import { ListarListaPrecioDetalles } from '../../application/use-cases/lista-precio/ListarListaPrecioDetalles';
import { ListarListasPrecio } from '../../application/use-cases/lista-precio/ListarListasPrecio';
import { UpsertListaPrecioDetalle } from '../../application/use-cases/lista-precio/UpsertListaPrecioDetalle';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const LISTA = '22222222-2222-4222-8222-222222222222';
const ITEM = '33333333-3333-4333-8333-333333333333';
const DETALLE = '44444444-4444-4444-8444-444444444444';

const listas: ListaPrecioRecord[] = [
  { id: LISTA, nombre: 'Mayoreo', monedaCodigo: 'USD', esDefault: false, activo: true },
];

class FakeDetalleRepository implements ListaPrecioDetalleRepositoryPort {
  readonly guardados: UpsertListaPrecioDetalleInput[] = [];
  readonly precios = new Map<string, ListaPrecioDetalleRecord>();

  async upsert(input: UpsertListaPrecioDetalleInput): Promise<ListaPrecioDetalleRecord> {
    this.guardados.push(input);
    const row = { id: DETALLE, listaPrecioId: input.listaPrecioId, itemId: input.itemId, precioUnitario: input.precioUnitario };
    this.precios.set(input.itemId, row);
    return row;
  }

  async listarPorLista(): Promise<ListaPrecioDetalleRecord[]> { return [...this.precios.values()]; }

  async buscarPrecio(_listaPrecioId: string, itemId: string): Promise<ListaPrecioDetalleRecord | null> {
    return this.precios.get(itemId) ?? null;
  }
}

const catalogStub = { listListasPrecio: async () => listas } as unknown as CatalogRepositoryPort;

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
  const detalles = new FakeDetalleRepository();
  const app = buildServer({
    config,
    health: { ping: async () => undefined },
    storage: storageStub,
    listasPrecio: {
      listar: new ListarListasPrecio(catalogStub),
      listarDetalles: new ListarListaPrecioDetalles(detalles),
      buscarDetalle: new BuscarListaPrecioDetalle(detalles),
      upsertDetalle: new UpsertListaPrecioDetalle(detalles),
    },
  });
  return { app, detalles };
}

describe('rutas HTTP de listas de precio', () => {
  it('GET lista las listas de precio y sus detalles', async () => {
    const { app } = crearApp();
    const listado = await app.inject({ method: 'GET', url: '/catalogo/listas-precio' });
    expect(listado.statusCode).toBe(200);
    expect(listado.json()).toEqual(listas);

    const detalles = await app.inject({ method: 'GET', url: `/catalogo/listas-precio/${LISTA}/detalles` });
    expect(detalles.statusCode).toBe(200);
    expect(detalles.json()).toEqual([]);
    await app.close();
  });

  it('GET por lista e ítem responde 404 si no hay precio', async () => {
    const { app } = crearApp();
    const res = await app.inject({ method: 'GET', url: `/catalogo/listas-precio/${LISTA}/detalles/${ITEM}` });
    expect(res.statusCode).toBe(404);
    await app.close();
  });

  it('PUT requiere actor', async () => {
    const { app } = crearApp();
    const res = await app.inject({
      method: 'PUT', url: `/catalogo/listas-precio/${LISTA}/detalles`,
      payload: { itemId: ITEM, precioUnitario: '10.5000' },
    });
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it('PUT rechaza precio inválido', async () => {
    const { app } = crearApp();
    const res = await app.inject({
      method: 'PUT', url: `/catalogo/listas-precio/${LISTA}/detalles`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { itemId: ITEM, precioUnitario: 'abc' },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('PUT hace upsert y guarda el actor', async () => {
    const { app, detalles } = crearApp();
    const res = await app.inject({
      method: 'PUT', url: `/catalogo/listas-precio/${LISTA}/detalles`,
      headers: { 'x-usuario-id': USUARIO },
      payload: { itemId: ITEM, precioUnitario: 10.5 },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ listaPrecioId: LISTA, itemId: ITEM, precioUnitario: '10.5' });
    expect(detalles.guardados[0]?.actorId).toBe(USUARIO);

    const buscado = await app.inject({ method: 'GET', url: `/catalogo/listas-precio/${LISTA}/detalles/${ITEM}` });
    expect(buscado.statusCode).toBe(200);
    await app.close();
  });
});
