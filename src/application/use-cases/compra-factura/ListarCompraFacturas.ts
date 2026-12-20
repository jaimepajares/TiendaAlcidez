import type { CompraFactura } from '../../../domain/entities/CompraFactura';
import type { CompraFacturaRepositoryPort } from '../../ports/CompraFacturaRepositoryPort';

export class ListarCompraFacturas {
  constructor(private readonly facturas: CompraFacturaRepositoryPort) {}
  async ejecutar(): Promise<CompraFactura[]> {
    return this.facturas.listar();
  }
}
