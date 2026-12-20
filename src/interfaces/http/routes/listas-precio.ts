import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BuscarListaPrecioDetalle } from '../../../application/use-cases/lista-precio/BuscarListaPrecioDetalle';
import type { ListarListaPrecioDetalles } from '../../../application/use-cases/lista-precio/ListarListaPrecioDetalles';
import type { ListarListasPrecio } from '../../../application/use-cases/lista-precio/ListarListasPrecio';
import type { UpsertListaPrecioDetalle } from '../../../application/use-cases/lista-precio/UpsertListaPrecioDetalle';
import { detalleValidacion, leerActor, responderError } from './shared';

export interface ListasPrecioUseCases {
  listar: ListarListasPrecio;
  listarDetalles: ListarListaPrecioDetalles;
  buscarDetalle: BuscarListaPrecioDetalle;
  upsertDetalle: UpsertListaPrecioDetalle;
}

const idSchema = z.object({ listaPrecioId: z.string().uuid(), itemId: z.string().uuid().optional() });
const upsertSchema = z.object({
  itemId: z.string().uuid(),
  precioUnitario: z.union([z.string(), z.number()]).transform((v) => String(v).trim()),
});

export function registerListasPrecioRoutes(app: FastifyInstance, casos: ListasPrecioUseCases): void {
  app.get('/catalogo/listas-precio', async (_request, reply) => {
    try { return reply.send(await casos.listar.ejecutar()); }
    catch (error) { return responderError(reply, error, 'lista_precio'); }
  });

  app.get('/catalogo/listas-precio/:listaPrecioId/detalles', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(await casos.listarDetalles.ejecutar(params.data.listaPrecioId)); }
    catch (error) { return responderError(reply, error, 'lista_precio_detalle'); }
  });

  app.get('/catalogo/listas-precio/:listaPrecioId/detalles/:itemId', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try {
      return reply.send(await casos.buscarDetalle.ejecutar({
        listaPrecioId: params.data.listaPrecioId,
        itemId: params.data.itemId!,
      }));
    } catch (error) { return responderError(reply, error, 'lista_precio_detalle'); }
  });

  app.put('/catalogo/listas-precio/:listaPrecioId/detalles', async (request, reply) => {
    const actorId = leerActor(request, reply);
    if (!actorId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    const body = upsertSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      return reply.send(await casos.upsertDetalle.ejecutar({
        listaPrecioId: params.data.listaPrecioId,
        itemId: body.data.itemId,
        precioUnitario: body.data.precioUnitario,
        actorId,
      }));
    } catch (error) { return responderError(reply, error, 'lista_precio_detalle'); }
  });
}
