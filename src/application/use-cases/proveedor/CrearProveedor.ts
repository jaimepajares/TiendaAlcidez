import {
  Proveedor,
  type ProveedorContactoInput,
  type ProveedorCuentaBancoInput,
  type ProveedorDireccionInput,
} from '../../../domain/entities/Proveedor';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { EstadoProveedor, TipoPago } from '../../../domain/value-objects/proveedor';
import type { TipoPersona } from '../../../domain/value-objects/cliente';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';
import { auditoriaCreacion } from './cambios';

export interface CrearProveedorInput {
  /** `usuario.id` ya resuelto por la capa de entrada. */
  usuarioId: string;
  tipoPersona: TipoPersona;
  razonSocial?: string | null;
  nombres?: string | null;
  apellidos?: string | null;
  nit?: string | null;
  nrc?: string | null;
  esAgenteRetencion?: boolean;
  esAgentePercepcion?: boolean;
  categoriaProveedorId?: string | null;
  tipoPagoPreferido?: TipoPago;
  diasPlazo?: number;
  monedaCodigo?: string;
  estado?: EstadoProveedor;
  activo?: boolean;
  contactos?: readonly ProveedorContactoInput[];
  direcciones?: readonly ProveedorDireccionInput[];
  cuentasBancarias?: readonly ProveedorCuentaBancoInput[];
}

/**
 * Alta de proveedor (T8 de `Docs/plan_implementacion.md`).
 *
 * El perfil general exige `proveedor.crear`. Registrar cuentas bancarias toca
 * datos sensibles y exige además `proveedor.cuenta.aprobar` (spec §3.2). Las
 * cuentas nuevas nunca nacen homologadas: eso ocurre por el flujo dedicado
 * (RN-PROV-02).
 */
export class CrearProveedor {
  constructor(
    private readonly proveedores: ProveedorRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: CrearProveedorInput): Promise<Proveedor> {
    await this.permisos.assert(input.usuarioId, 'proveedor.crear');
    if ((input.cuentasBancarias?.length ?? 0) > 0) {
      await this.permisos.assert(input.usuarioId, 'proveedor.cuenta.aprobar');
    }

    const proveedor = this.construir(input);
    const creado = await this.proveedores.crear(proveedor);

    await this.auditoria.record({
      actorId: input.usuarioId,
      entidad: 'proveedor',
      entidadId: creado.id,
      accion: 'crear',
      cambios: auditoriaCreacion(creado.toSnapshot()),
    });

    return creado;
  }

  private construir(input: CrearProveedorInput): Proveedor {
    try {
      return Proveedor.crear({
        tipoPersona: input.tipoPersona,
        razonSocial: input.razonSocial,
        nombres: input.nombres,
        apellidos: input.apellidos,
        nit: input.nit,
        nrc: input.nrc,
        esAgenteRetencion: input.esAgenteRetencion,
        esAgentePercepcion: input.esAgentePercepcion,
        categoriaProveedorId: input.categoriaProveedorId,
        tipoPagoPreferido: input.tipoPagoPreferido,
        diasPlazo: input.diasPlazo,
        monedaCodigo: input.monedaCodigo,
        estado: input.estado,
        activo: input.activo,
        contactos: input.contactos,
        direcciones: input.direcciones,
        cuentasBancarias: input.cuentasBancarias?.map((cuenta) => ({
          ...cuenta,
          homologada: false,
        })),
        createdBy: input.usuarioId,
        updatedBy: input.usuarioId,
      });
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }
  }
}
