import type { VentaOrden } from '../../../domain/entities/VentaOrden';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { VentaOrdenRepositoryPort } from '../../ports/VentaOrdenRepositoryPort';

export class ObtenerVentaOrden {
  constructor(private readonly ordenes: VentaOrdenRepositoryPort) {}
  async ejecutar(id: string): Promise<VentaOrden> {
    const orden = await this.ordenes.buscarPorId(id);
    if (!orden) throw new NotFoundError(`Orden de venta no encontrada: ${id}`);
    return orden;
  }
}
