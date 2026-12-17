import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ListarCompraRecepcionesPorOrden } from '../../../application/use-cases/compra-recepcion/ListarCompraRecepcionesPorOrden';
import type { RegistrarCompraRecepcion } from '../../../application/use-cases/compra-recepcion/RegistrarCompraRecepcion';
import type { CompraRecepcion } from '../../../domain/entities/CompraRecepcion';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface CompraRecepcionUseCases {
  registrar: RegistrarCompraRecepcion;
  listarPorOrden: ListarCompraRecepcionesPorOrden;
}

const cantidad = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, { message: 'Cantidad inválida' });
const lineaSchema = z.object({ ordenDetalleId: z.string().uuid(), cantidadRecibida: cantidad });
const crearSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  observaciones: texto(1000).nullish(),
  detalles: z.array(lineaSchema).min(1),
});
const ordenIdSchema = z.object({ id: z.string().uuid() });

function aRespuesta(r: CompraRecepcion) {
  const s = r.toSnapshot();
  return { ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() };
}

export function registerCompraRecepcionRoutes(app: FastifyInstance, casos: CompraRecepcionUseCases): void {
  app.post('/compras/ordenes/:id/recepciones', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = ordenIdSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    const body = crearSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const recepcion = await casos.registrar.ejecutar({ usuarioId, ordenId: params.data.id, ...body.data });
      return reply.code(201).send(aRespuesta(recepcion));
    } catch (error) {
      return responderError(reply, error, 'compra_recepcion');
    }
  });

  app.get('/compras/ordenes/:id/recepciones', async (request, reply) => {
    const params = ordenIdSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try {
      return reply.send((await casos.listarPorOrden.ejecutar(params.data.id)).map(aRespuesta));
    } catch (error) {
      return responderError(reply, error, 'compra_recepcion');
    }
  });
}
