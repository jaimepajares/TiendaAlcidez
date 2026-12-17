import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ActualizarItem } from '../../../application/use-cases/catalogo/ActualizarItem';
import type { CrearItem } from '../../../application/use-cases/catalogo/CrearItem';
import type { ListarItems } from '../../../application/use-cases/catalogo/ListarItems';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface CatalogoUseCases {
  listarItems: ListarItems;
  crearItem: CrearItem;
  actualizarItem: ActualizarItem;
}

const crearItemSchema = z.object({
  codigo: texto(50),
  nombre: texto(200),
  descripcion: texto(1000).nullish(),
  activo: z.boolean().optional(),
});

const actualizarItemSchema = crearItemSchema.partial();
const idSchema = z.object({ id: z.string().uuid() });
const listarQuerySchema = z.object({
  includeInactive: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((v) => v === 'true'),
});

export function registerCatalogoRoutes(app: FastifyInstance, casos: CatalogoUseCases): void {
  app.get('/catalogo/items', async (request, reply) => {
    const query = listarQuerySchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send(detalleValidacion(query.error));
    try {
      const items = await casos.listarItems.ejecutar(query.data.includeInactive);
      return reply.send(items);
    } catch (error) {
      return responderError(reply, error, 'item');
    }
  });

  app.post('/catalogo/items', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = crearItemSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const item = await casos.crearItem.ejecutar(body.data);
      return reply.code(201).send(item);
    } catch (error) {
      return responderError(reply, error, 'item');
    }
  });

  app.patch('/catalogo/items/:id', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    const body = actualizarItemSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const item = await casos.actualizarItem.ejecutar(params.data.id, body.data);
      return reply.send(item);
    } catch (error) {
      return responderError(reply, error, 'item');
    }
  });
}
