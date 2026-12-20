import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ListarDtePorDocumento } from '../../../application/use-cases/dte/ListarDtePorDocumento';
import type { TransmitirDte } from '../../../application/use-cases/dte/TransmitirDte';
import { detalleValidacion, leerActor, responderError } from './shared';

export interface DteUseCases {
  transmitir: TransmitirDte;
  listarPorDocumento: ListarDtePorDocumento;
}

const transmitirSchema = z.object({
  documentoTipo: z.literal('venta_factura'),
  documentoId: z.string().uuid(),
});

const consultaSchema = z.object({
  documentoTipo: z.literal('venta_factura'),
  documentoId: z.string().uuid(),
});

export function registerDteRoutes(app: FastifyInstance, casos: DteUseCases): void {
  app.post('/dte/transmisiones', async (request, reply) => {
    const actorId = leerActor(request, reply);
    if (!actorId) return;
    const body = transmitirSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      return reply.code(201).send(await casos.transmitir.ejecutar({ ...body.data, actorId }));
    } catch (error) {
      return responderError(reply, error, 'dte_transmision');
    }
  });

  app.get('/dte/transmisiones', async (request, reply) => {
    const query = consultaSchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send(detalleValidacion(query.error));
    try {
      return reply.send(await casos.listarPorDocumento.ejecutar(query.data));
    } catch (error) {
      return responderError(reply, error, 'dte_transmision');
    }
  });
}
