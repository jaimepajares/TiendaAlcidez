import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CompraOrdenRepositoryPort } from '../../ports/CompraOrdenRepositoryPort';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';
import type { LineaOrdenInput } from './CrearCompraOrden';

export interface ActualizarCompraOrdenInput {
  usuarioId: string;
  id: string;
  proveedorId?: string;
  fecha?: string;
  fechaEntregaEsperada?: string | null;
  monedaCodigo?: string;
  observaciones?: string | null;
  detalles?: LineaOrdenInput[];
}

export class ActualizarCompraOrden {
  constructor(
    private readonly ordenes: CompraOrdenRepositoryPort,
    private readonly proveedores: ProveedorRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: ActualizarCompraOrdenInput) {
    await this.permisos.assert(input.usuarioId, 'compra.orden.crear');
    const actual = await this.ordenes.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Orden de compra no encontrada: ${input.id}`);
    if (await this.ordenes.tieneDocumentosVinculados(actual.id)) {
      throw new ValidationError('No se puede modificar una OC con recepciones o facturas vinculadas');
    }
    if (input.proveedorId) {
      const proveedor = await this.proveedores.buscarPorId(input.proveedorId);
      if (!proveedor) throw new NotFoundError(`Proveedor no encontrado: ${input.proveedorId}`);
      if (proveedor.estado === 'inactivo' || proveedor.estado === 'bloqueado') {
        throw new ValidationError(`No se puede asignar proveedor ${proveedor.estado} (RN-PROV-01)`);
      }
    }
    try {
      const actualizada = actual.actualizarBorrador({
        proveedorId: input.proveedorId,
        fecha: input.fecha,
        fechaEntregaEsperada: input.fechaEntregaEsperada,
        monedaCodigo: input.monedaCodigo,
        observaciones: input.observaciones,
        detalles: input.detalles,
        updatedBy: input.usuarioId,
      });
      const guardada = await this.ordenes.actualizar(actualizada);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'compra_orden',
        entidadId: guardada.id,
        accion: 'actualizar',
        cambios: { ...guardada.toSnapshot() },
      });
      return guardada;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
