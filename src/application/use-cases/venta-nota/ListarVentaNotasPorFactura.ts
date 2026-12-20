import type { VentaNotaRecord, VentaNotaRepositoryPort } from '../../ports/VentaNotaRepositoryPort';

export class ListarVentaNotasPorFactura {
  constructor(private readonly notas: VentaNotaRepositoryPort) {}

  async ejecutar(facturaId: string): Promise<VentaNotaRecord[]> {
    return this.notas.listarPorFactura(facturaId);
  }
}
