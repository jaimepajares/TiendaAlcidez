import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CompraOrdenRepositoryPort } from '../../ports/CompraOrdenRepositoryPort';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export class AprobarCompraOrden {
  constructor(
    private readonly ordenes: CompraOrdenRepositoryPort,
    private readonly proveedores: ProveedorRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: { usuarioId: string; id: string }) {
    await this.permisos.assert(input.usuarioId, 'compra.orden.aprobar');
    const actual = await this.ordenes.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Orden de compra no encontrada: ${input.id}`);
    const proveedor = await this.proveedores.buscarPorId(actual.proveedorId);
    if (!proveedor) throw new NotFoundError(`Proveedor no encontrado: ${actual.proveedorId}`);
    if (proveedor.estado === 'inactivo' || proveedor.estado === 'bloqueado') {
      throw new ValidationError(`No se puede autorizar OC: proveedor ${proveedor.estado} (RN-PROV-01)`);
    }
    try {
      const transicionada =
        actual.estado === 'borrador'
          ? actual.transicionar('pendiente_aprobacion', input.usuarioId).transicionar('aprobado', input.usuarioId)
          : actual.transicionar('aprobado', input.usuarioId);
      const guardada = await this.ordenes.actualizar(transicionada);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'compra_orden',
        entidadId: guardada.id,
        accion: 'aprobar',
        cambios: { estado: { anterior: actual.estado, nuevo: guardada.estado } },
      });
      return guardada;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
