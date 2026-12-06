import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CompraRequisicionRepositoryPort } from '../../ports/CompraRequisicionRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export class AnularCompraRequisicion {
  constructor(
    private readonly repo: CompraRequisicionRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: { usuarioId: string; id: string }) {
    await this.permisos.assert(input.usuarioId, 'compra.requisicion.aprobar');
    const actual = await this.repo.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Requisición no encontrada: ${input.id}`);
    try {
      const anulada = actual.transicionar('anulado', input.usuarioId);
      const guardada = await this.repo.actualizar(anulada);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'compra_requisicion',
        entidadId: guardada.id,
        accion: 'anular',
        cambios: { estado: { anterior: actual.estado, nuevo: guardada.estado } },
      });
      return guardada;
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }
  }
}
