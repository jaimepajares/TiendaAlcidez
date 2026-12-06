import { CompraRequisicion } from '../../../domain/entities/CompraRequisicion';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CompraRequisicionRepositoryPort } from '../../ports/CompraRequisicionRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';
import type { DetalleRequisicionInput } from './CrearCompraRequisicion';

export interface ActualizarCompraRequisicionInput {
  usuarioId: string;
  id: string;
  fecha?: string;
  observaciones?: string | null;
  detalles?: DetalleRequisicionInput[];
}

export class ActualizarCompraRequisicion {
  constructor(
    private readonly repo: CompraRequisicionRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: ActualizarCompraRequisicionInput): Promise<CompraRequisicion> {
    await this.permisos.assert(input.usuarioId, 'compra.requisicion.crear');
    const actual = await this.repo.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Requisición no encontrada: ${input.id}`);
    try {
      const actualizada = actual.actualizarBorrador({
        fecha: input.fecha,
        observaciones: input.observaciones,
        detalles: input.detalles,
        updatedBy: input.usuarioId,
      });
      const guardada = await this.repo.actualizar(actualizada);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'compra_requisicion',
        entidadId: guardada.id,
        accion: 'actualizar',
        cambios: { ...guardada.toSnapshot() },
      });
      return guardada;
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }
  }
}
