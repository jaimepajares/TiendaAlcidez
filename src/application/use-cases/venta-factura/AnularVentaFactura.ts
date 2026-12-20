import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { VentaFacturaRepositoryPort } from '../../ports/VentaFacturaRepositoryPort';
import type { VentaFactura } from '../../../domain/entities/VentaFactura';

export class AnularVentaFactura {
  constructor(private readonly facturas: VentaFacturaRepositoryPort) {}
  async ejecutar(input: { id: string; actorId?: string | null }): Promise<VentaFactura> {
    const actual = await this.facturas.buscarPorId(input.id);
    if (!actual) throw new NotFoundError(`Factura de venta no encontrada: ${input.id}`);
    try {
      return await this.facturas.anular(input.id, input.actorId ?? null);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
