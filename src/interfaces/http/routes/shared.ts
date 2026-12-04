import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ForbiddenError } from '../../../domain/errors/ForbiddenError';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';

/**
 * Utilidades HTTP compartidas por las rutas de Fase 1.
 *
 * La autenticación completa queda fuera de alcance (D11); mientras tanto el
 * `usuario.id` llega en el encabezado `x-usuario-id`, que la capa de entrada
 * confía y usa para RBAC y auditoría.
 */

/** Texto obligatorio y recortado con longitud máxima. */
export const texto = (max: number) => z.string().trim().min(1).max(max);

const usuarioIdSchema = z.uuid();

/** Lee y valida el actor; responde 401 y devuelve `null` si no es válido. */
export function leerActor(request: FastifyRequest, reply: FastifyReply): string | null {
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

/** Cuerpo de error de validación de Zod. */
export function detalleValidacion(error: z.ZodError): { error: string; detalles: unknown } {
  return {
    error: 'validacion',
    detalles: error.issues.map((issue) => ({
      campo: issue.path.join('.'),
      mensaje: issue.message,
    })),
  };
}

/** Nombre de restricción de PostgreSQL envuelto por Drizzle, si existe. */
export function restriccionDe(error: unknown): string | undefined {
  const cause = (error as { cause?: { constraint_name?: string } })?.cause;
  return cause?.constraint_name;
}

/**
 * Traduce errores de dominio y de base al contrato HTTP. `etiqueta` solo se usa
 * en el log del error no controlado.
 */
export function responderError(
  reply: FastifyReply,
  error: unknown,
  etiqueta: string,
): FastifyReply {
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
    const mensaje =
      restriccion.includes('nit') || restriccion.includes('nrc')
        ? 'Identificador fiscal duplicado'
        : 'Registro duplicado';
    return reply.code(409).send({ error: 'conflicto', mensaje });
  }
  if (restriccion?.endsWith('_chk')) {
    return reply
      .code(400)
      .send({ error: 'validacion', mensaje: `Restricción incumplida: ${restriccion}` });
  }

  reply.log.error(error, `error no controlado al procesar ${etiqueta}`);
  return reply.code(500).send({ error: 'error_interno' });
}
