import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { VentaOrdenRepositoryPort } from '../../ports/VentaOrdenRepositoryPort';

export class AnularVentaOrden {
  constructor(private readonly ordenes: VentaOrdenRepositoryPort, private readonly auditoria: AuditRepositoryPort) {}
  async ejecutar(input: { usuarioId: string; id: string }) {
    const actual = await this.ordenes.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Orden de venta no encontrada: ${input.id}`);
    try {
      const guardada = await this.ordenes.actualizar(actual.transicionar('anulada', input.usuarioId));
      await this.auditoria.record({ actorId: input.usuarioId, entidad: 'venta_orden', entidadId: guardada.id, accion: 'anular', cambios: { estado: { anterior: actual.estado, nuevo: guardada.estado } } });
      return guardada;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
