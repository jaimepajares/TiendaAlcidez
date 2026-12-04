import type { Cliente } from '../../../domain/entities/Cliente';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import { Money } from '../../../domain/value-objects/Money';
import type { EstadoCliente, TipoPersona } from '../../../domain/value-objects/cliente';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';
import { calcularCambios } from './cambios';

export interface ActualizarClienteInput {
  usuarioId: string;
  id: string;
  tipoPersona?: TipoPersona;
  razonSocial?: string | null;
  nombres?: string | null;
  apellidos?: string | null;
  nombreComercial?: string | null;
  nit?: string | null;
  nrc?: string | null;
  dui?: string | null;
  pasaporte?: string | null;
  esContribuyenteIva?: boolean;
  esAgenteRetencion?: boolean;
  esAgentePercepcion?: boolean;
  categoriaClienteId?: string | null;
  zonaId?: string | null;
  listaPrecioId?: string | null;
  /** Monto decimal como texto (`"250.00"`), nunca `float`. */
  limiteCredito?: string;
  diasPlazo?: number;
  estado?: EstadoCliente;
  activo?: boolean;
}

/**
 * Edición de cliente (T6 de `Docs/plan_implementacion.md`).
 *
 * RN-CLI-02: si el cambio toca `limite_credito` o `dias_plazo` exige
 * `cliente.credito.aprobar`; el resto de la edición exige `cliente.crear`.
 * Cada cambio deja su diff en `audit_log`.
 */
export class ActualizarCliente {
  constructor(
    private readonly clientes: ClienteRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: ActualizarClienteInput): Promise<Cliente> {
    const antes = await this.clientes.buscarPorId(input.id);
    if (!antes) {
      throw new NotFoundError(`Cliente no encontrado: ${input.id}`);
    }

    const cambiaCredito = input.limiteCredito !== undefined || input.diasPlazo !== undefined;
    await this.permisos.assert(
      input.usuarioId,
      cambiaCredito ? 'cliente.credito.aprobar' : 'cliente.crear',
    );

    let entidad: Cliente;
    try {
      entidad = antes.actualizar({
        tipoPersona: input.tipoPersona,
        razonSocial: input.razonSocial,
        nombres: input.nombres,
        apellidos: input.apellidos,
        nombreComercial: input.nombreComercial,
        nit: input.nit,
        nrc: input.nrc,
        dui: input.dui,
        pasaporte: input.pasaporte,
        esContribuyenteIva: input.esContribuyenteIva,
        esAgenteRetencion: input.esAgenteRetencion,
        esAgentePercepcion: input.esAgentePercepcion,
        categoriaClienteId: input.categoriaClienteId,
        zonaId: input.zonaId,
        listaPrecioId: input.listaPrecioId,
        limiteCredito:
          input.limiteCredito !== undefined
            ? Money.fromDecimalString(input.limiteCredito)
            : undefined,
        diasPlazo: input.diasPlazo,
        estado: input.estado,
        activo: input.activo,
        updatedBy: input.usuarioId,
      });
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }

    const actualizado = await this.clientes.actualizar(entidad);

    await this.auditoria.record({
      actorId: input.usuarioId,
      entidad: 'cliente',
      entidadId: actualizado.id,
      accion: cambiaCredito ? 'cambiar_credito' : 'actualizar',
      cambios: calcularCambios(antes.toSnapshot(), actualizado.toSnapshot()),
    });

    return actualizado;
  }
}
