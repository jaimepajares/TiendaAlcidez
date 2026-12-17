import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CrearVentaCotizacion } from '../../../application/use-cases/venta-cotizacion/CrearVentaCotizacion';
import type { ListarVentaCotizaciones } from '../../../application/use-cases/venta-cotizacion/ListarVentaCotizaciones';
import type { ObtenerVentaCotizacion } from '../../../application/use-cases/venta-cotizacion/ObtenerVentaCotizacion';
import type { AprobarVentaCotizacion } from '../../../application/use-cases/venta-cotizacion/AprobarVentaCotizacion';
import type { AnularVentaCotizacion } from '../../../application/use-cases/venta-cotizacion/AnularVentaCotizacion';
import type { VentaCotizacion } from '../../../domain/entities/VentaCotizacion';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface VentaCotizacionUseCases {
  crear: CrearVentaCotizacion;
  listar: ListarVentaCotizaciones;
  obtener: ObtenerVentaCotizacion;
  aprobar: AprobarVentaCotizacion;
  anular: AnularVentaCotizacion;
}

const monto = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v), { message: 'Monto inválido' });
const cantidad = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, { message: 'Cantidad inválida' });
const lineaSchema = z.object({ itemId: z.string().uuid(), cantidad, precioUnitario: monto, descuento: monto.optional(), impuestoId: z.string().uuid().nullish() });

const crearSchema = z.object({
  clienteId: z.string().uuid(),
  fechaEmision: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fechaVencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monedaCodigo: z.string().length(3).optional(),
  observaciones: texto(1000).nullish(),
  detalles: z.array(lineaSchema).min(1),
});

const idSchema = z.object({ id: z.string().uuid() });
function aRespuesta(c: VentaCotizacion) { const s = c.toSnapshot(); return { ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() }; }

export function registerVentaCotizacionRoutes(app: FastifyInstance, casos: VentaCotizacionUseCases): void {
  app.post('/ventas/cotizaciones', async (request, reply) => {
    const usuarioId = leerActor(request, reply); if (!usuarioId) return;
    const body = crearSchema.safeParse(request.body); if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try { return reply.code(201).send(aRespuesta(await casos.crear.ejecutar({ usuarioId, ...body.data }))); }
    catch (error) { return responderError(reply, error, 'venta_cotizacion'); }
  });
  app.get('/ventas/cotizaciones', async (_r, reply) => {
    try { return reply.send((await casos.listar.ejecutar()).map(aRespuesta)); }
    catch (error) { return responderError(reply, error, 'venta_cotizacion'); }
  });
  app.get('/ventas/cotizaciones/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params); if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.obtener.ejecutar(params.data.id))); }
    catch (error) { return responderError(reply, error, 'venta_cotizacion'); }
  });
  app.post('/ventas/cotizaciones/:id/aprobar', async (request, reply) => {
    const usuarioId = leerActor(request, reply); if (!usuarioId) return;
    const params = idSchema.safeParse(request.params); if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.aprobar.ejecutar({ usuarioId, id: params.data.id }))); }
    catch (error) { return responderError(reply, error, 'venta_cotizacion'); }
  });
  app.post('/ventas/cotizaciones/:id/anular', async (request, reply) => {
    const usuarioId = leerActor(request, reply); if (!usuarioId) return;
    const params = idSchema.safeParse(request.params); if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.anular.ejecutar({ usuarioId, id: params.data.id }))); }
    catch (error) { return responderError(reply, error, 'venta_cotizacion'); }
  });
}
