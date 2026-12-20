import type { VentaFactura } from '../../../domain/entities/VentaFactura';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { VentaFacturaRepositoryPort } from '../../ports/VentaFacturaRepositoryPort';

export class ObtenerVentaFactura {
  constructor(private readonly facturas: VentaFacturaRepositoryPort) {}
  async ejecutar(id: string): Promise<VentaFactura> {
    const factura = await this.facturas.buscarPorId(id);
    if (!factura) throw new NotFoundError(`Factura de venta no encontrada: ${id}`);
    return factura;
  }
}
