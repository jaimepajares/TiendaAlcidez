import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ActualizarCliente } from '../../../application/use-cases/cliente/ActualizarCliente';
import type { CambiarEstadoCliente } from '../../../application/use-cases/cliente/CambiarEstadoCliente';
import type { CrearCliente } from '../../../application/use-cases/cliente/CrearCliente';
import type { ListarClientes } from '../../../application/use-cases/cliente/ListarClientes';
import type { ObtenerCliente } from '../../../application/use-cases/cliente/ObtenerCliente';
import type { Cliente } from '../../../domain/entities/Cliente';
import { ForbiddenError } from '../../../domain/errors/ForbiddenError';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import { ESTADOS_CLIENTE, TIPOS_PERSONA } from '../../../domain/value-objects/cliente';

/** Casos de uso ya resueltos por el composition root. */
export interface ClienteUseCases {
  crear: CrearCliente;
  actualizar: ActualizarCliente;
  cambiarEstado: CambiarEstadoCliente;
  obtener: ObtenerCliente;
  listar: ListarClientes;
}

const texto = (max: number) => z.string().trim().min(1).max(max);

/**
 * Acepta un monto como texto o número y lo normaliza a string decimal. Se
 * rechaza en el borde cualquier valor negativo o con más de dos decimales; el
 * dominio vuelve a validar al construir `Money`.
 */
const monto = z
  .union([z.string(), z.number()])
  .transform((valor) => String(valor).trim())
  .refine((valor) => /^\d+(\.\d{1,2})?$/.test(valor), {
    message: 'Monto inválido: decimal no negativo con hasta dos decimales',
  });

const crearClienteSchema = z.object({
  tipoPersona: z.enum(TIPOS_PERSONA),
  razonSocial: texto(200).nullish(),
  nombres: texto(150).nullish(),
  apellidos: texto(150).nullish(),
  nombreComercial: texto(200).nullish(),
  nit: texto(20).nullish(),
  nrc: texto(20).nullish(),
  dui: texto(20).nullish(),
  pasaporte: texto(20).nullish(),
  esContribuyenteIva: z.boolean().optional(),
  esAgenteRetencion: z.boolean().optional(),
  esAgentePercepcion: z.boolean().optional(),
  categoriaClienteId: z.uuid().nullish(),
  zonaId: z.uuid().nullish(),
  listaPrecioId: z.uuid().nullish(),
  limiteCredito: monto.optional(),
  diasPlazo: z.number().int().nonnegative().optional(),
  estado: z.enum(ESTADOS_CLIENTE).optional(),
  activo: z.boolean().optional(),
});

const actualizarClienteSchema = crearClienteSchema.partial();
const cambiarEstadoSchema = z.object({ estado: z.enum(ESTADOS_CLIENTE) });
const idSchema = z.object({ id: z.uuid() });
const usuarioIdSchema = z.uuid();

/**
 * La autenticación completa queda fuera de Fase 1 (D11). Mientras tanto el
 * `usuario.id` llega en el encabezado `x-usuario-id`, que la capa de entrada
 * confía y usa para RBAC y auditoría.
 */
function leerActor(request: FastifyRequest, reply: FastifyReply): string | null {
  const crudo = request.headers['x-usuario-id'];
  const valor = Array.isArray(crudo) ? crudo[0] : crudo;
  const parseado = usuarioIdSchema.safeParse(valor);

  if (!parseado.success) {
    reply.code(401).send({
      error: 'no_autenticado',
      mensaje: 'Falta o es inválido el encabezado x-usuario-id',
    });
    return null;
  }

  return parseado.data;
}

function detalleValidacion(error: z.ZodError): { error: string; detalles: unknown } {
  return {
    error: 'validacion',
    detalles: error.issues.map((issue) => ({
      campo: issue.path.join('.'),
      mensaje: issue.message,
    })),
  };
}

function restriccionDe(error: unknown): string | undefined {
  const cause = (error as { cause?: { constraint_name?: string } })?.cause;
  return cause?.constraint_name;
}

function responderError(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof ForbiddenError) {
    return reply.code(403).send({ error: 'prohibido', permiso: error.codigo });
  }
  if (error instanceof NotFoundError) {
    return reply.code(404).send({ error: 'no_encontrado', mensaje: error.message });
  }
  if (error instanceof ValidationError) {
    return reply.code(400).send({ error: 'validacion', mensaje: error.message });
  }

  const restriccion = restriccionDe(error);
  if (restriccion?.endsWith('_uq')) {
    return reply
      .code(409)
      .send({ error: 'conflicto', mensaje: 'Identificador fiscal duplicado' });
  }
  if (restriccion?.endsWith('_chk')) {
    return reply
      .code(400)
      .send({ error: 'validacion', mensaje: `Restricción incumplida: ${restriccion}` });
  }

  reply.log.error(error, 'error no controlado al procesar cliente');
  return reply.code(500).send({ error: 'error_interno' });
}

/** Proyección explícita: los value objects no se serializan directo a JSON. */
function aRespuesta(cliente: Cliente): Record<string, unknown> {
  const snapshot = cliente.toSnapshot();
  return {
    id: snapshot.id,
    tipoPersona: snapshot.tipoPersona,
    razonSocial: snapshot.razonSocial,
    nombres: snapshot.nombres,
    apellidos: snapshot.apellidos,
    nombreComercial: snapshot.nombreComercial,
    nit: snapshot.nit,
    nrc: snapshot.nrc,
    dui: snapshot.dui,
    pasaporte: snapshot.pasaporte,
    esContribuyenteIva: snapshot.esContribuyenteIva,
    esAgenteRetencion: snapshot.esAgenteRetencion,
    esAgentePercepcion: snapshot.esAgentePercepcion,
    categoriaClienteId: snapshot.categoriaClienteId,
    zonaId: snapshot.zonaId,
    listaPrecioId: snapshot.listaPrecioId,
    limiteCredito: snapshot.limiteCredito,
    diasPlazo: snapshot.diasPlazo,
    estado: snapshot.estado,
    activo: snapshot.activo,
    createdAt: snapshot.createdAt.toISOString(),
    updatedAt: snapshot.updatedAt.toISOString(),
    createdBy: snapshot.createdBy,
    updatedBy: snapshot.updatedBy,
  };
}

/** Registra las rutas `/clientes` (T6 de `Docs/plan_implementacion.md`). */
export function registerClienteRoutes(app: FastifyInstance, casos: ClienteUseCases): void {
  app.post('/clientes', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;

    const body = crearClienteSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send(detalleValidacion(body.error));
    }

    try {
      const cliente = await casos.crear.ejecutar({ usuarioId, ...body.data });
      return reply.code(201).send(aRespuesta(cliente));
    } catch (error) {
      return responderError(reply, error);
    }
  });

  app.get('/clientes', async (_request, reply) => {
    try {
      const clientes = await casos.listar.ejecutar();
      return reply.send(clientes.map(aRespuesta));
    } catch (error) {
      return responderError(reply, error);
    }
  });

  app.get('/clientes/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(detalleValidacion(params.error));
    }

    try {
      const cliente = await casos.obtener.ejecutar(params.data.id);
      return reply.send(aRespuesta(cliente));
    } catch (error) {
      return responderError(reply, error);
    }
  });

  app.patch('/clientes/:id', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;

    const params = idSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(detalleValidacion(params.error));
    }

    const body = actualizarClienteSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send(detalleValidacion(body.error));
    }

    try {
      const cliente = await casos.actualizar.ejecutar({
        usuarioId,
        id: params.data.id,
        ...body.data,
      });
      return reply.send(aRespuesta(cliente));
    } catch (error) {
      return responderError(reply, error);
    }
  });

  app.patch('/clientes/:id/estado', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;

    const params = idSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(detalleValidacion(params.error));
    }

    const body = cambiarEstadoSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send(detalleValidacion(body.error));
    }

    try {
      const cliente = await casos.cambiarEstado.ejecutar({
        usuarioId,
        id: params.data.id,
        estado: body.data.estado,
      });
      return reply.send(aRespuesta(cliente));
    } catch (error) {
      return responderError(reply, error);
    }
  });
}
