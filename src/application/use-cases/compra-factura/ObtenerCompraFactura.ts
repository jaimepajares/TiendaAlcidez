import type { CompraFactura } from '../../../domain/entities/CompraFactura';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { CompraFacturaRepositoryPort } from '../../ports/CompraFacturaRepositoryPort';

export class ObtenerCompraFactura {
  constructor(private readonly facturas: CompraFacturaRepositoryPort) {}
  async ejecutar(id: string): Promise<CompraFactura> {
    const factura = await this.facturas.buscarPorId(id);
    if (!factura) throw new NotFoundError(`Factura de compra no encontrada: ${id}`);
    return factura;
  }
}
