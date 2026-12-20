import type { VentaFacturaRepositoryPort, VentaSerieRecord } from '../../ports/VentaFacturaRepositoryPort';

export class ListarVentaSeries {
  constructor(private readonly facturas: VentaFacturaRepositoryPort) {}
  async ejecutar(): Promise<VentaSerieRecord[]> {
    return this.facturas.listarSeries();
  }
}
