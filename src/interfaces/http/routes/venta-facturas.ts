import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AnularVentaFactura } from '../../../application/use-cases/venta-factura/AnularVentaFactura';
import type { CrearVentaSerie } from '../../../application/use-cases/venta-factura/CrearVentaSerie';
import type { EmitirVentaFactura } from '../../../application/use-cases/venta-factura/EmitirVentaFactura';
import type { ListarVentaFacturas } from '../../../application/use-cases/venta-factura/ListarVentaFacturas';
import type { ListarVentaSeries } from '../../../application/use-cases/venta-factura/ListarVentaSeries';
import type { ObtenerVentaFactura } from '../../../application/use-cases/venta-factura/ObtenerVentaFactura';
import type { VentaFactura } from '../../../domain/entities/VentaFactura';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface VentaFacturaUseCases {
  crearSerie: CrearVentaSerie;
  listarSeries: ListarVentaSeries;
  emitir: EmitirVentaFactura;
  listar: ListarVentaFacturas;
  obtener: ObtenerVentaFactura;
  anular: AnularVentaFactura;
}

const monto = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v), { message: 'Monto inválido' });
const cantidad = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, { message: 'Cantidad inválida' });
const tipoDte = z.enum(['consumidor_final', 'ccf']);
const tipoDteSerie = z.enum(['consumidor_final', 'ccf', 'nota_credito', 'nota_debito']);

const lineaSchema = z.object({ itemId: z.string().uuid(), cantidad, precioUnitario: monto, descuento: monto.optional(), impuestoId: z.string().uuid().nullish() });

const crearSerieSchema = z.object({
  tipoDte: tipoDteSerie,
  serie: texto(20),
  correlativoDesde: z.number().int().positive().optional(),
  correlativoHasta: z.number().int().positive(),
  activa: z.boolean().optional(),
});
const emitirSchema = z.object({
  clienteId: z.string().uuid(),
  ordenId: z.string().uuid().nullish(),
  serieId: z.string().uuid(),
  tipoDte,
  fechaEmision: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monedaCodigo: z.string().length(3).optional(),
  tipoPago: z.enum(['contado', 'credito']).optional(),
  observaciones: texto(1000).nullish(),
  fechaVencimientoCredito: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  detalles: z.array(lineaSchema).min(1),
});
const idSchema = z.object({ id: z.string().uuid() });

function aRespuesta(f: VentaFactura) {
  const s = f.toSnapshot();
  return { ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() };
}

export function registerVentaFacturaRoutes(app: FastifyInstance, casos: VentaFacturaUseCases): void {
  app.post('/ventas/facturas/series', async (request, reply) => {
    const actorId = leerActor(request, reply); if (!actorId) return;
    const body = crearSerieSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try { return reply.code(201).send(await casos.crearSerie.ejecutar({ ...body.data, actorId })); }
    catch (error) { return responderError(reply, error, 'venta_serie'); }
  });
  app.get('/ventas/facturas/series', async (_r, reply) => {
    try { return reply.send(await casos.listarSeries.ejecutar()); }
    catch (error) { return responderError(reply, error, 'venta_serie'); }
  });
  app.post('/ventas/facturas', async (request, reply) => {
    const actorId = leerActor(request, reply); if (!actorId) return;
    const body = emitirSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try { return reply.code(201).send(aRespuesta(await casos.emitir.ejecutar({ ...body.data, actorId }))); }
    catch (error) { return responderError(reply, error, 'venta_factura'); }
  });
  app.get('/ventas/facturas', async (_r, reply) => {
    try { return reply.send((await casos.listar.ejecutar()).map(aRespuesta)); }
    catch (error) { return responderError(reply, error, 'venta_factura'); }
  });
  app.get('/ventas/facturas/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params); if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.obtener.ejecutar(params.data.id))); }
    catch (error) { return responderError(reply, error, 'venta_factura'); }
  });
  app.post('/ventas/facturas/:id/anular', async (request, reply) => {
    const actorId = leerActor(request, reply); if (!actorId) return;
    const params = idSchema.safeParse(request.params); if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.anular.ejecutar({ id: params.data.id, actorId }))); }
    catch (error) { return responderError(reply, error, 'venta_factura'); }
  });
}
