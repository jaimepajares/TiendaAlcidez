import type { Proveedor } from '../../../domain/entities/Proveedor';
import type {
  ProveedorContactoInput,
  ProveedorCuentaBancoInput,
  ProveedorDireccionInput,
} from '../../../domain/entities/Proveedor';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { EstadoProveedor, TipoPago } from '../../../domain/value-objects/proveedor';
import type { TipoPersona } from '../../../domain/value-objects/cliente';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';
import { calcularCambios, resumirCuentas } from './cambios';

export interface ActualizarProveedorInput {
  usuarioId: string;
  id: string;
  tipoPersona?: TipoPersona;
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
 * Edición de proveedor (T8 de `Docs/plan_implementacion.md`).
 *
 * La edición general exige `proveedor.crear`. Agregar, quitar o modificar
 * cuentas bancarias toca datos sensibles y exige además
 * `proveedor.cuenta.aprobar` (spec §3.2). Cambiar el número de cuenta o el
 * banco reinicia `homologada` (RN-PROV-02); la homologación solo se recupera
 * por el caso de uso dedicado.
 */
export class ActualizarProveedor {
  constructor(
    private readonly proveedores: ProveedorRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: ActualizarProveedorInput): Promise<Proveedor> {
    const antes = await this.proveedores.buscarPorId(input.id);
    if (!antes) {
      throw new NotFoundError(`Proveedor no encontrado: ${input.id}`);
    }

    await this.permisos.assert(input.usuarioId, 'proveedor.crear');

    const cuentasCambian =
      input.cuentasBancarias !== undefined && this.difierenCuentas(antes, input.cuentasBancarias);
    if (cuentasCambian) {
      await this.permisos.assert(input.usuarioId, 'proveedor.cuenta.aprobar');
    }

    let entidad: Proveedor;
    try {
      entidad = antes.actualizar({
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
        cuentasBancarias: cuentasCambian
          ? this.mergeCuentas(antes, input.cuentasBancarias!)
          : undefined,
        updatedBy: input.usuarioId,
      });
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }

    const actualizado = await this.proveedores.actualizar(entidad);

    const cambios = calcularCambios(antes.toSnapshot(), actualizado.toSnapshot());
    if (cambios) {
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'proveedor',
        entidadId: actualizado.id,
        accion: 'actualizar',
        cambios,
      });
    }

    if (cuentasCambian) {
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'proveedor',
        entidadId: actualizado.id,
        accion: 'actualizar_cuentas',
        cambios: {
          antes: resumirCuentas(antes.toSnapshot()),
          despues: resumirCuentas(actualizado.toSnapshot()),
        },
      });
    }

    return actualizado;
  }

  /**
   * Determina si la lista propuesta cambia las cuentas actuales. Una cuenta sin
   * `id` se considera nueva y por tanto un cambio.
   */
  private difierenCuentas(
    antes: Proveedor,
    propuestas: readonly ProveedorCuentaBancoInput[],
  ): boolean {
    if (antes.cuentasBancarias.length !== propuestas.length) {
      return true;
    }

    return propuestas.some((propuesta) => {
      if (!propuesta.id) {
        return true;
      }

      const actual = antes.cuentasBancarias.find((cuenta) => cuenta.id === propuesta.id);
      if (!actual) {
        return true;
      }

      return (
        actual.bancoId !== propuesta.bancoId.trim() ||
        actual.tipoCuenta !== propuesta.tipoCuenta ||
        actual.numeroCuenta !== propuesta.numeroCuenta.trim() ||
        actual.titular !== propuesta.titular.trim() ||
        actual.swiftIban !== (propuesta.swiftIban?.trim() || null) ||
        actual.monedaCodigo !== (propuesta.monedaCodigo?.trim().toUpperCase() ?? 'USD') ||
        actual.esPrincipal !== (propuesta.esPrincipal ?? false)
      );
    });
  }

  /**
   * Fusiona la lista propuesta con el estado actual conservando la
   * homologación de las cuentas cuyo número y banco no cambiaron.
   */
  private mergeCuentas(
    antes: Proveedor,
    propuestas: readonly ProveedorCuentaBancoInput[],
  ): ProveedorCuentaBancoInput[] {
    const existentes = new Map(
      antes.cuentasBancarias.map((cuenta) => [cuenta.id, cuenta] as const),
    );

    return propuestas.map((propuesta) => {
      const previa = propuesta.id ? existentes.get(propuesta.id) : undefined;
      const homologada =
        previa !== undefined &&
        previa.bancoId === propuesta.bancoId.trim() &&
        previa.numeroCuenta === propuesta.numeroCuenta.trim()
          ? previa.homologada
          : false;

      return {
        ...propuesta,
        id: propuesta.id ?? previa?.id,
        homologada,
      };
    });
  }
}
