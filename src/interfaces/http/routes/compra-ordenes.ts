import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ActualizarCompraOrden } from '../../../application/use-cases/compra-orden/ActualizarCompraOrden';
import type { AnularCompraOrden } from '../../../application/use-cases/compra-orden/AnularCompraOrden';
import type { AprobarCompraOrden } from '../../../application/use-cases/compra-orden/AprobarCompraOrden';
import type { CrearCompraOrden } from '../../../application/use-cases/compra-orden/CrearCompraOrden';
import type { ListarCompraOrdenes } from '../../../application/use-cases/compra-orden/ListarCompraOrdenes';
import type { ObtenerCompraOrden } from '../../../application/use-cases/compra-orden/ObtenerCompraOrden';
import type { CompraOrden } from '../../../domain/entities/CompraOrden';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface CompraOrdenUseCases {
  crear: CrearCompraOrden;
  actualizar: ActualizarCompraOrden;
  aprobar: AprobarCompraOrden;
  anular: AnularCompraOrden;
  obtener: ObtenerCompraOrden;
  listar: ListarCompraOrdenes;
}

const monto = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,4})?$/.test(v), { message: 'Monto inválido' });
const cantidad = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, { message: 'Cantidad inválida' });

const lineaSchema = z.object({
  itemId: z.string().uuid(),
  cantidad,
  precioUnitario: monto,
  descuento: monto.optional(),
  impuestoId: z.string().uuid().nullish(),
});

const crearSchema = z.object({
  proveedorId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fechaEntregaEsperada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  monedaCodigo: z.string().length(3).optional(),
  observaciones: texto(1000).nullish(),
  detalles: z.array(lineaSchema).min(1),
});
const actualizarSchema = crearSchema.partial();
const idSchema = z.object({ id: z.string().uuid() });

function aRespuesta(o: CompraOrden) {
  const s = o.toSnapshot();
  return {
    ...s,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

export function registerCompraOrdenRoutes(app: FastifyInstance, casos: CompraOrdenUseCases): void {
  app.post('/compras/ordenes', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = crearSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      return reply.code(201).send(aRespuesta(await casos.crear.ejecutar({ usuarioId, ...body.data })));
    } catch (error) { return responderError(reply, error, 'compra_orden'); }
  });
  app.get('/compras/ordenes', async (_r, reply) => {
    try { return reply.send((await casos.listar.ejecutar()).map(aRespuesta)); }
    catch (error) { return responderError(reply, error, 'compra_orden'); }
  });
  app.get('/compras/ordenes/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.obtener.ejecutar(params.data.id))); }
    catch (error) { return responderError(reply, error, 'compra_orden'); }
  });
  app.patch('/compras/ordenes/:id', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    const body = actualizarSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      return reply.send(aRespuesta(await casos.actualizar.ejecutar({ usuarioId, id: params.data.id, ...body.data })));
    } catch (error) { return responderError(reply, error, 'compra_orden'); }
  });
  app.post('/compras/ordenes/:id/aprobar', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.aprobar.ejecutar({ usuarioId, id: params.data.id }))); }
    catch (error) { return responderError(reply, error, 'compra_orden'); }
  });
  app.post('/compras/ordenes/:id/anular', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.anular.ejecutar({ usuarioId, id: params.data.id }))); }
    catch (error) { return responderError(reply, error, 'compra_orden'); }
  });
}
