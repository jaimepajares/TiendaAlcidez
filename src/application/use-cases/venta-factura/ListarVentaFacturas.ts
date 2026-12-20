import type { VentaFactura } from '../../../domain/entities/VentaFactura';
import type { VentaFacturaRepositoryPort } from '../../ports/VentaFacturaRepositoryPort';

export class ListarVentaFacturas {
  constructor(private readonly facturas: VentaFacturaRepositoryPort) {}
  async ejecutar(): Promise<VentaFactura[]> {
    return this.facturas.listar();
  }
}
