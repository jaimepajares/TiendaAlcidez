import { CompraOrden } from '../../../domain/entities/CompraOrden';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CompraOrdenRepositoryPort } from '../../ports/CompraOrdenRepositoryPort';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export interface LineaOrdenInput {
  itemId: string;
  cantidad: string;
  precioUnitario: string;
  descuento?: string;
  impuestoId?: string | null;
}

export interface CrearCompraOrdenInput {
  usuarioId: string;
  proveedorId: string;
  fecha: string;
  fechaEntregaEsperada?: string | null;
  monedaCodigo?: string;
  observaciones?: string | null;
  detalles: LineaOrdenInput[];
}

export class CrearCompraOrden {
  constructor(
    private readonly ordenes: CompraOrdenRepositoryPort,
    private readonly proveedores: ProveedorRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: CrearCompraOrdenInput): Promise<CompraOrden> {
    await this.permisos.assert(input.usuarioId, 'compra.orden.crear');
    const proveedor = await this.proveedores.buscarPorId(input.proveedorId);
    if (!proveedor) throw new NotFoundError(`Proveedor no encontrado: ${input.proveedorId}`);
    if (proveedor.estado === 'inactivo' || proveedor.estado === 'bloqueado') {
      throw new ValidationError(`No se puede crear OC: proveedor ${proveedor.estado} (RN-PROV-01)`);
    }
    try {
      const orden = CompraOrden.crear({
        proveedorId: input.proveedorId,
        fecha: input.fecha,
        fechaEntregaEsperada: input.fechaEntregaEsperada,
        monedaCodigo: input.monedaCodigo,
        observaciones: input.observaciones,
        detalles: input.detalles,
        createdBy: input.usuarioId,
        updatedBy: input.usuarioId,
      });
      const creada = await this.ordenes.crear(orden);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'compra_orden',
        entidadId: creada.id,
        accion: 'crear',
        cambios: { ...creada.toSnapshot() },
      });
      return creada;
    } catch (error) {
      if (error instanceof ValidationError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
