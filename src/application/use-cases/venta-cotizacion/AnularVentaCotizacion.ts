import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { VentaCotizacionRepositoryPort } from '../../ports/VentaCotizacionRepositoryPort';

export class AnularVentaCotizacion {
  constructor(private readonly cotizaciones: VentaCotizacionRepositoryPort, private readonly auditoria: AuditRepositoryPort) {}
  async ejecutar(input: { usuarioId: string; id: string }) {
    const actual = await this.cotizaciones.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Cotización no encontrada: ${input.id}`);
    try {
      const guardada = await this.cotizaciones.actualizar(actual.transicionar('anulada', input.usuarioId));
      await this.auditoria.record({ actorId: input.usuarioId, entidad: 'venta_cotizacion', entidadId: guardada.id, accion: 'anular', cambios: { estado: { anterior: actual.estado, nuevo: guardada.estado } } });
      return guardada;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
