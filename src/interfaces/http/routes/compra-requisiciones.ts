import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ActualizarCompraRequisicion } from '../../../application/use-cases/compra-requisicion/ActualizarCompraRequisicion';
import type { AnularCompraRequisicion } from '../../../application/use-cases/compra-requisicion/AnularCompraRequisicion';
import type { AprobarCompraRequisicion } from '../../../application/use-cases/compra-requisicion/AprobarCompraRequisicion';
import type { CrearCompraRequisicion } from '../../../application/use-cases/compra-requisicion/CrearCompraRequisicion';
import type { ListarCompraRequisiciones } from '../../../application/use-cases/compra-requisicion/ListarCompraRequisiciones';
import type { ObtenerCompraRequisicion } from '../../../application/use-cases/compra-requisicion/ObtenerCompraRequisicion';
import type { CompraRequisicion } from '../../../domain/entities/CompraRequisicion';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface CompraRequisicionUseCases {
  crear: CrearCompraRequisicion;
  actualizar: ActualizarCompraRequisicion;
  aprobar: AprobarCompraRequisicion;
  anular: AnularCompraRequisicion;
  obtener: ObtenerCompraRequisicion;
  listar: ListarCompraRequisiciones;
}

const cantidad = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, {
    message: 'Cantidad inválida: decimal positivo con hasta 4 decimales',
  });

const detalleSchema = z.object({
  itemId: z.string().uuid(),
  cantidad,
  observaciones: texto(500).nullish(),
});

const crearSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)'),
  observaciones: texto(1000).nullish(),
  detalles: z.array(detalleSchema).min(1),
});

const actualizarSchema = crearSchema.partial();
const idSchema = z.object({ id: z.string().uuid() });

function aRespuesta(req: CompraRequisicion): Record<string, unknown> {
  const s = req.toSnapshot();
  return {
    id: s.id,
    fecha: s.fecha,
    estado: s.estado,
    observaciones: s.observaciones,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    createdBy: s.createdBy,
    updatedBy: s.updatedBy,
    detalles: s.detalles.map((d) => ({
      id: d.id,
      itemId: d.itemId,
      cantidad: d.cantidad,
      observaciones: d.observaciones,
    })),
  };
}

export function registerCompraRequisicionRoutes(
  app: FastifyInstance,
  casos: CompraRequisicionUseCases,
): void {
  app.post('/compras/requisiciones', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = crearSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const req = await casos.crear.ejecutar({ usuarioId, ...body.data });
      return reply.code(201).send(aRespuesta(req));
    } catch (error) {
      return responderError(reply, error, 'compra_requisicion');
    }
  });

  app.get('/compras/requisiciones', async (_request, reply) => {
    try {
      const items = await casos.listar.ejecutar();
      return reply.send(items.map(aRespuesta));
    } catch (error) {
      return responderError(reply, error, 'compra_requisicion');
    }
  });

  app.get('/compras/requisiciones/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try {
      const req = await casos.obtener.ejecutar(params.data.id);
      return reply.send(aRespuesta(req));
    } catch (error) {
      return responderError(reply, error, 'compra_requisicion');
    }
  });

  app.patch('/compras/requisiciones/:id', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    const body = actualizarSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const req = await casos.actualizar.ejecutar({ usuarioId, id: params.data.id, ...body.data });
      return reply.send(aRespuesta(req));
    } catch (error) {
      return responderError(reply, error, 'compra_requisicion');
    }
  });

  app.post('/compras/requisiciones/:id/aprobar', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try {
      const req = await casos.aprobar.ejecutar({ usuarioId, id: params.data.id });
      return reply.send(aRespuesta(req));
    } catch (error) {
      return responderError(reply, error, 'compra_requisicion');
    }
  });

  app.post('/compras/requisiciones/:id/anular', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try {
      const req = await casos.anular.ejecutar({ usuarioId, id: params.data.id });
      return reply.send(aRespuesta(req));
    } catch (error) {
      return responderError(reply, error, 'compra_requisicion');
    }
  });
}
