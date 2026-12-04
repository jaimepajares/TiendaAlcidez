import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ActualizarProveedor } from '../../../application/use-cases/proveedor/ActualizarProveedor';
import type { CrearProveedor } from '../../../application/use-cases/proveedor/CrearProveedor';
import type { HomologarCuentaProveedor } from '../../../application/use-cases/proveedor/HomologarCuentaProveedor';
import type { ListarProveedores } from '../../../application/use-cases/proveedor/ListarProveedores';
import type { ObtenerProveedor } from '../../../application/use-cases/proveedor/ObtenerProveedor';
import type { Proveedor } from '../../../domain/entities/Proveedor';
import { TIPOS_PERSONA } from '../../../domain/value-objects/cliente';
import {
  ESTADOS_PROVEEDOR,
  TIPOS_CONTACTO,
  TIPOS_CUENTA_BANCO,
  TIPOS_DIRECCION,
  TIPOS_PAGO,
} from '../../../domain/value-objects/proveedor';
import { detalleValidacion, leerActor, responderError, texto } from './shared';

/** Casos de uso ya resueltos por el composition root. */
export interface ProveedorUseCases {
  crear: CrearProveedor;
  actualizar: ActualizarProveedor;
  homologarCuenta: HomologarCuentaProveedor;
  obtener: ObtenerProveedor;
  listar: ListarProveedores;
}

const codigoMoneda = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, 'Código de moneda inválido');

const contactoInput = z.object({
  id: z.uuid().optional(),
  tipoContacto: z.enum(TIPOS_CONTACTO),
  nombre: texto(150),
  cargo: texto(100).nullish(),
  telefono: texto(30).nullish(),
  email: z.email().max(320).nullish(),
  esPrincipal: z.boolean().optional(),
});

const direccionInput = z.object({
  id: z.uuid().optional(),
  tipoDireccion: z.enum(TIPOS_DIRECCION),
  linea1: texto(200),
  linea2: texto(200).nullish(),
  municipioId: z.uuid().nullish(),
  codigoPostal: texto(20).nullish(),
  referencia: z.string().trim().max(500).nullish(),
  esPrincipal: z.boolean().optional(),
});

/**
 * Cuenta bancaria de entrada. `homologada` se omite a propósito: solo el flujo
 * dedicado (con `proveedor.cuenta.aprobar`) puede activarla.
 */
const cuentaInput = z.object({
  id: z.uuid().optional(),
  bancoId: z.uuid(),
  tipoCuenta: z.enum(TIPOS_CUENTA_BANCO),
  numeroCuenta: texto(50),
  titular: texto(200),
  swiftIban: texto(34).nullish(),
  monedaCodigo: codigoMoneda.optional(),
  esPrincipal: z.boolean().optional(),
});

const crearProveedorSchema = z.object({
  tipoPersona: z.enum(TIPOS_PERSONA),
  razonSocial: texto(200).nullish(),
  nombres: texto(150).nullish(),
  apellidos: texto(150).nullish(),
  nit: texto(20).nullish(),
  nrc: texto(20).nullish(),
  esAgenteRetencion: z.boolean().optional(),
  esAgentePercepcion: z.boolean().optional(),
  categoriaProveedorId: z.uuid().nullish(),
  tipoPagoPreferido: z.enum(TIPOS_PAGO).optional(),
  diasPlazo: z.number().int().nonnegative().optional(),
  monedaCodigo: codigoMoneda.optional(),
  estado: z.enum(ESTADOS_PROVEEDOR).optional(),
  activo: z.boolean().optional(),
  contactos: z.array(contactoInput).optional(),
  direcciones: z.array(direccionInput).optional(),
  cuentasBancarias: z.array(cuentaInput).optional(),
});

const actualizarProveedorSchema = crearProveedorSchema.partial();
const idSchema = z.object({ id: z.uuid() });
const idCuentaSchema = z.object({ id: z.uuid(), cuentaId: z.uuid() });

/** Proyección explícita: los value objects no se serializan directo a JSON. */
function aRespuesta(proveedor: Proveedor): Record<string, unknown> {
  const snapshot = proveedor.toSnapshot();
  return {
    id: snapshot.id,
    tipoPersona: snapshot.tipoPersona,
    razonSocial: snapshot.razonSocial,
    nombres: snapshot.nombres,
    apellidos: snapshot.apellidos,
    nit: snapshot.nit,
    nrc: snapshot.nrc,
    esAgenteRetencion: snapshot.esAgenteRetencion,
    esAgentePercepcion: snapshot.esAgentePercepcion,
    categoriaProveedorId: snapshot.categoriaProveedorId,
    tipoPagoPreferido: snapshot.tipoPagoPreferido,
    diasPlazo: snapshot.diasPlazo,
    monedaCodigo: snapshot.monedaCodigo,
    estado: snapshot.estado,
    activo: snapshot.activo,
    contactos: snapshot.contactos,
    direcciones: snapshot.direcciones,
    cuentasBancarias: snapshot.cuentasBancarias,
    createdAt: snapshot.createdAt.toISOString(),
    updatedAt: snapshot.updatedAt.toISOString(),
    createdBy: snapshot.createdBy,
    updatedBy: snapshot.updatedBy,
  };
}

/** Registra las rutas `/proveedores` (T8 de `Docs/plan_implementacion.md`). */
export function registerProveedorRoutes(
  app: FastifyInstance,
  casos: ProveedorUseCases,
): void {
  app.post('/proveedores', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;

    const body = crearProveedorSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send(detalleValidacion(body.error));
    }

    try {
      const proveedor = await casos.crear.ejecutar({ usuarioId, ...body.data });
      return reply.code(201).send(aRespuesta(proveedor));
    } catch (error) {
      return responderError(reply, error, 'proveedor');
    }
  });

  app.get('/proveedores', async (_request, reply) => {
    try {
      const proveedores = await casos.listar.ejecutar();
      return reply.send(proveedores.map(aRespuesta));
    } catch (error) {
      return responderError(reply, error, 'proveedor');
    }
  });

  app.get('/proveedores/:id', async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(detalleValidacion(params.error));
    }

    try {
      const proveedor = await casos.obtener.ejecutar(params.data.id);
      return reply.send(aRespuesta(proveedor));
    } catch (error) {
      return responderError(reply, error, 'proveedor');
    }
  });

  app.patch('/proveedores/:id', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;

    const params = idSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(detalleValidacion(params.error));
    }

    const body = actualizarProveedorSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send(detalleValidacion(body.error));
    }

    try {
      const proveedor = await casos.actualizar.ejecutar({
        usuarioId,
        id: params.data.id,
        ...body.data,
      });
      return reply.send(aRespuesta(proveedor));
    } catch (error) {
      return responderError(reply, error, 'proveedor');
    }
  });

  app.patch('/proveedores/:id/cuentas/:cuentaId/homologar', async (request, reply) => {
    const usuarioId = leerActor(request, reply);
    if (!usuarioId) return;

    const params = idCuentaSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(detalleValidacion(params.error));
    }

    try {
      const proveedor = await casos.homologarCuenta.ejecutar({
        usuarioId,
        proveedorId: params.data.id,
        cuentaId: params.data.cuentaId,
      });
      return reply.send(aRespuesta(proveedor));
    } catch (error) {
      return responderError(reply, error, 'proveedor');
    }
  });
}
