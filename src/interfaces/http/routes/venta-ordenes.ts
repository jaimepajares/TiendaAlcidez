import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CrearVentaOrden } from '../../../application/use-cases/venta-orden/CrearVentaOrden';
import type { ListarVentaOrdenes } from '../../../application/use-cases/venta-orden/ListarVentaOrdenes';
import type { ObtenerVentaOrden } from '../../../application/use-cases/venta-orden/ObtenerVentaOrden';
import type { ConfirmarVentaOrden } from '../../../application/use-cases/venta-orden/ConfirmarVentaOrden';
import type { AnularVentaOrden } from '../../../application/use-cases/venta-orden/AnularVentaOrden';
import type { VentaOrden } from '../../../domain/entities/VentaOrden';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface VentaOrdenUseCases {
  crear: CrearVentaOrden;
  listar: ListarVentaOrdenes;
  obtener: ObtenerVentaOrden;
  confirmar: ConfirmarVentaOrden;
  anular: AnularVentaOrden;
}

const monto = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v), { message: 'Monto inválido' });
const cantidad = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, { message: 'Cantidad inválida' });

const lineaSchema = z.object({
  itemId: z.string().uuid(),
  cantidad,
  precioUnitario: monto,
  descuento: monto.optional(),
  impuestoId: z.string().uuid().nullish(),
});

const crearSchema = z.object({
  clienteId: z.string().uuid(),
  cotizacionId: z.string().uuid().nullish(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monedaCodigo: z.string().length(3).optional(),
  tipoPago: z.enum(['contado', 'credito']).optional(),
  observaciones: texto(1000).nullish(),
  detalles: z.array(lineaSchema).min(1),
});

const idSchema = z.object({ id: z.string().uuid() });

function aRespuesta(o: VentaOrden) {
  const s = o.toSnapshot();
  return { ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() };
}

export function registerVentaOrdenRoutes(app: FastifyInstance, casos: VentaOrdenUseCases): void {
  app.post('/ventas/ordenes', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = crearSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      return reply.code(201).send(aRespuesta(await casos.crear.ejecutar({ usuarioId, ...body.data })));
    } catch (error) { return responderError(reply, error, 'venta_orden'); }
  });

  app.get('/ventas/ordenes', async (_r, reply) => {
    try { return reply.send((await casos.listar.ejecutar()).map(aRespuesta)); }
    catch (error) { return responderError(reply, error, 'venta_orden'); }
  });

  app.get('/ventas/ordenes/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.obtener.ejecutar(params.data.id))); }
    catch (error) { return responderError(reply, error, 'venta_orden'); }
  });

  app.post('/ventas/ordenes/:id/confirmar', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.confirmar.ejecutar({ usuarioId, id: params.data.id }))); }
    catch (error) { return responderError(reply, error, 'venta_orden'); }
  });

  app.post('/ventas/ordenes/:id/anular', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.anular.ejecutar({ usuarioId, id: params.data.id }))); }
    catch (error) { return responderError(reply, error, 'venta_orden'); }
  });
}
