import type { Cliente } from '../../../domain/entities/Cliente';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { EstadoCliente } from '../../../domain/value-objects/cliente';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export interface CambiarEstadoClienteInput {
  usuarioId: string;
  id: string;
  estado: EstadoCliente;
}

/**
 * Transición de estado de cliente (T6 de `Docs/plan_implementacion.md`).
 *
 * Los estados son de control crediticio, por eso exige
 * `cliente.credito.aprobar`. La Fase 1 no define un grafo de transiciones
 * permitidas: se acepta cualquier estado válido del enum y se audita el cambio.
 */
export class CambiarEstadoCliente {
  constructor(
    private readonly clientes: ClienteRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: CambiarEstadoClienteInput): Promise<Cliente> {
    await this.permisos.assert(input.usuarioId, 'cliente.credito.aprobar');

    const antes = await this.clientes.buscarPorId(input.id);
    if (!antes) {
      throw new NotFoundError(`Cliente no encontrado: ${input.id}`);
    }

    let entidad: Cliente;
    try {
      entidad = antes.actualizar({ estado: input.estado, updatedBy: input.usuarioId });
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }

    const actualizado = await this.clientes.actualizar(entidad);

    await this.auditoria.record({
      actorId: input.usuarioId,
      entidad: 'cliente',
      entidadId: actualizado.id,
      accion: 'cambiar_estado',
      cambios: { estado: { antes: antes.estado, despues: actualizado.estado } },
    });

    return actualizado;
  }
}
