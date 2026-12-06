import { CompraRequisicion } from '../../../domain/entities/CompraRequisicion';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CompraRequisicionRepositoryPort } from '../../ports/CompraRequisicionRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export interface DetalleRequisicionInput {
  itemId: string;
  cantidad: string;
  observaciones?: string | null;
}

export interface CrearCompraRequisicionInput {
  usuarioId: string;
  fecha: string;
  observaciones?: string | null;
  detalles: DetalleRequisicionInput[];
}

export class CrearCompraRequisicion {
  constructor(
    private readonly repo: CompraRequisicionRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: CrearCompraRequisicionInput): Promise<CompraRequisicion> {
    await this.permisos.assert(input.usuarioId, 'compra.requisicion.crear');
    try {
      const req = CompraRequisicion.crear({
        fecha: input.fecha,
        observaciones: input.observaciones,
        detalles: input.detalles,
        createdBy: input.usuarioId,
        updatedBy: input.usuarioId,
      });
      const creada = await this.repo.crear(req);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'compra_requisicion',
        entidadId: creada.id,
        accion: 'crear',
        cambios: { ...creada.toSnapshot() },
      });
      return creada;
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }
  }
}
