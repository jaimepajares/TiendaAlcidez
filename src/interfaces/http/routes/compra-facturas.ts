import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ListarCompraFacturas } from '../../../application/use-cases/compra-factura/ListarCompraFacturas';
import type { ObtenerCompraFactura } from '../../../application/use-cases/compra-factura/ObtenerCompraFactura';
import type { RegistrarCompraFactura } from '../../../application/use-cases/compra-factura/RegistrarCompraFactura';
import type { CompraFactura } from '../../../domain/entities/CompraFactura';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

export interface CompraFacturaUseCases {
  registrar: RegistrarCompraFactura;
  listar: ListarCompraFacturas;
  obtener: ObtenerCompraFactura;
}

const monto = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v), { message: 'Monto inválido' });
const cantidad = z.union([z.string(), z.number()]).transform((v) => String(v).trim()).refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, { message: 'Cantidad inválida' });
const lineaSchema = z.object({
  ordenDetalleId: z.string().uuid(),
  itemId: z.string().uuid(),
  cantidad,
  precioUnitario: monto,
  descuento: monto.optional(),
  impuestoId: z.string().uuid().nullish(),
});

const crearSchema = z.object({
  proveedorId: z.string().uuid(),
  numeroFacturaProveedor: texto(100),
  fechaEmision: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fechaVencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  monedaCodigo: z.string().length(3).optional(),
  observaciones: texto(1000).nullish(),
  ordenIds: z.array(z.string().uuid()).min(1),
  detalles: z.array(lineaSchema).min(1),
});

const idSchema = z.object({ id: z.string().uuid() });

function aRespuesta(f: CompraFactura) {
  const s = f.toSnapshot();
  return { ...s, createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString() };
}

export function registerCompraFacturaRoutes(app: FastifyInstance, casos: CompraFacturaUseCases): void {
  app.post('/compras/facturas', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = crearSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const resultado = await casos.registrar.ejecutar({ usuarioId, ...body.data });
      return reply.code(201).send({ factura: aRespuesta(resultado.factura), cxp: resultado.cxp });
    } catch (error) {
      return responderError(reply, error, 'compra_factura');
    }
  });

  app.get('/compras/facturas', async (_r, reply) => {
    try { return reply.send((await casos.listar.ejecutar()).map(aRespuesta)); }
    catch (error) { return responderError(reply, error, 'compra_factura'); }
  });

  app.get('/compras/facturas/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(detalleValidacion(params.error));
    try { return reply.send(aRespuesta(await casos.obtener.ejecutar(params.data.id))); }
    catch (error) { return responderError(reply, error, 'compra_factura'); }
  });
}
