import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ConsultarAgingCxc } from '../../../application/use-cases/finanzas/ConsultarAgingCxc';
import type { ConsultarCxpPendientes } from '../../../application/use-cases/finanzas/ConsultarCxpPendientes';
import type { EvaluarMoraCxc } from '../../../application/use-cases/finanzas/EvaluarMoraCxc';
import type { RegistrarCobroCxc } from '../../../application/use-cases/finanzas/RegistrarCobroCxc';
import type { RegistrarPagoCxp } from '../../../application/use-cases/finanzas/RegistrarPagoCxp';
import { detalleValidacion, leerActor, responderError } from './shared';

export interface FinanzasUseCases {
  evaluarMoraCxc: EvaluarMoraCxc;
  consultarAgingCxc: ConsultarAgingCxc;
  registrarCobroCxc: RegistrarCobroCxc;
  consultarCxpPendientes: ConsultarCxpPendientes;
  registrarPagoCxp: RegistrarPagoCxp;
}

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)');
const monto = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, { message: 'Monto inválido' });

const evaluarMoraSchema = z.object({ hoy: fecha });
const agingQuerySchema = z.object({ hoy: fecha });

const cobroSchema = z.object({
  cxcDocumentoId: z.string().uuid(),
  monto,
  fecha,
  referencia: z.string().trim().max(200).nullish(),
});

const pagoSchema = z.object({
  cxpDocumentoId: z.string().uuid(),
  monto,
  fecha,
  referencia: z.string().trim().max(200).nullish(),
  medioPago: z.string().trim().max(30).optional(),
  cuentaBancariaId: z.string().uuid().nullish(),
});

export function registerFinanzasRoutes(app: FastifyInstance, casos: FinanzasUseCases): void {
  app.post('/finanzas/cxc/evaluar-mora', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = evaluarMoraSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const resultado = await casos.evaluarMoraCxc.ejecutar({ usuarioId, hoy: body.data.hoy });
      return reply.send(resultado);
    } catch (error) {
      return responderError(reply, error, 'cxc_documento');
    }
  });

  app.get('/finanzas/cxc/aging', async (request, reply) => {
    const query = agingQuerySchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send(detalleValidacion(query.error));
    try {
      const items = await casos.consultarAgingCxc.ejecutar({ hoy: query.data.hoy });
      return reply.send(items);
    } catch (error) {
      return responderError(reply, error, 'cxc_documento');
    }
  });

  app.post('/finanzas/cxc/cobros', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = cobroSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const doc = await casos.registrarCobroCxc.ejecutar({ ...body.data, actorId: usuarioId });
      return reply.code(201).send(doc);
    } catch (error) {
      return responderError(reply, error, 'cxc_documento');
    }
  });

  app.get('/finanzas/cxp/pendientes', async (_request, reply) => {
    try {
      const items = await casos.consultarCxpPendientes.ejecutar();
      return reply.send(items);
    } catch (error) {
      return responderError(reply, error, 'cxp_documento');
    }
  });

  app.post('/finanzas/cxp/pagos', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;
    const body = pagoSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(detalleValidacion(body.error));
    try {
      const resultado = await casos.registrarPagoCxp.ejecutar({ ...body.data, actorId: usuarioId });
      return reply.code(201).send(resultado);
    } catch (error) {
      return responderError(reply, error, 'cxp_documento');
    }
  });
}
