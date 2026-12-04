import { Cliente } from '../../../domain/entities/Cliente';
import { ValidationError } from '../../../domain/errors/ValidationError';
import { Money } from '../../../domain/value-objects/Money';
import type { EstadoCliente, TipoPersona } from '../../../domain/value-objects/cliente';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export interface CrearClienteInput {
  /** `usuario.id` ya resuelto por la capa de entrada. */
  usuarioId: string;
  tipoPersona: TipoPersona;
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
 * Alta de cliente (T6 de `Docs/plan_implementacion.md`).
 *
 * Exige `cliente.crear`, delega las invariantes en la entidad y deja registro
 * en `audit_log` con el snapshot creado.
 */
export class CrearCliente {
  constructor(
    private readonly clientes: ClienteRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: CrearClienteInput): Promise<Cliente> {
    await this.permisos.assert(input.usuarioId, 'cliente.crear');

    const cliente = this.construir(input);
    const creado = await this.clientes.crear(cliente);

    await this.auditoria.record({
      actorId: input.usuarioId,
      entidad: 'cliente',
      entidadId: creado.id,
      accion: 'crear',
      cambios: { ...creado.toSnapshot() },
    });

    return creado;
  }

  private construir(input: CrearClienteInput): Cliente {
    try {
      return Cliente.crear({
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
        createdBy: input.usuarioId,
        updatedBy: input.usuarioId,
      });
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }
  }
}
