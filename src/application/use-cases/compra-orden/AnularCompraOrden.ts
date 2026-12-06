import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CompraOrdenRepositoryPort } from '../../ports/CompraOrdenRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export class AnularCompraOrden {
  constructor(
    private readonly ordenes: CompraOrdenRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: { usuarioId: string; id: string }) {
    await this.permisos.assert(input.usuarioId, 'compra.orden.aprobar');
    const actual = await this.ordenes.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Orden de compra no encontrada: ${input.id}`);
    if (await this.ordenes.tieneDocumentosVinculados(actual.id)) {
      throw new ValidationError('No se puede anular una OC con recepciones o facturas vinculadas');
    }
    try {
      const anulada = actual.transicionar('anulado', input.usuarioId);
      const guardada = await this.ordenes.actualizar(anulada);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'compra_orden',
        entidadId: guardada.id,
        accion: 'anular',
        cambios: { estado: { anterior: actual.estado, nuevo: guardada.estado } },
      });
      return guardada;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
