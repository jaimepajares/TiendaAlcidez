import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { EmitirVentaNota } from '../../../application/use-cases/venta-nota/EmitirVentaNota';
import type { ListarVentaNotasPorFactura } from '../../../application/use-cases/venta-nota/ListarVentaNotasPorFactura';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface VentaNotaUseCases {
  emitir: EmitirVentaNota;
  listarPorFactura: ListarVentaNotasPorFactura;
}

const monto = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v), { message: 'Monto inválido' });
const cantidad = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, { message: 'Cantidad inválida' });

const lineaSchema = z.object({
  itemId: z.string().uuid(),
  cantidad,
  precioUnitario: monto,
  descuento: monto.optional(),
});

const emitirSchema = z.object({
  tipo: z.enum(['nota_credito', 'nota_debito']),
  clienteId: z.string().uuid(),
  facturaId: z.string().uuid(),
  serieId: z.string().uuid(),
  fechaEmision: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monedaCodigo: z.string().length(3).optional(),
  motivo: texto(1000).nullish(),
  detalles: z.array(lineaSchema).min(1),
});

const consultaSchema = z.object({ facturaId: z.string().uuid() });

export function registerVentaNotaRoutes(app: FastifyInstance, casos: VentaNotaUseCases): void {
  app.post('/ventas/notas', async (request, reply) => {
    const actorId = leerActor(request, reply);
    if (!actorId) return;
    const body = emitirSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      return reply.code(201).send(await casos.emitir.ejecutar({ ...body.data, actorId }));
    } catch (error) {
      return responderError(reply, error, 'venta_nota');
    }
  });

  app.get('/ventas/notas', async (request, reply) => {
    const query = consultaSchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send(detalleValidacion(query.error));
    try {
      return reply.send(await casos.listarPorFactura.ejecutar(query.data.facturaId));
    } catch (error) {
      return responderError(reply, error, 'venta_nota');
    }
  });
}
