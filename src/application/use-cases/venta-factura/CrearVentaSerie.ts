import type { CrearVentaSerieInput, VentaFacturaRepositoryPort, VentaSerieRecord } from '../../ports/VentaFacturaRepositoryPort';

export class CrearVentaSerie {
  constructor(private readonly facturas: VentaFacturaRepositoryPort) {}
  async ejecutar(input: CrearVentaSerieInput): Promise<VentaSerieRecord> {
    if (!input.serie?.trim()) throw new Error('La serie es obligatoria');
    if (!Number.isInteger(input.correlativoHasta) || input.correlativoHasta <= 0) throw new Error('El correlativo hasta debe ser un entero positivo');
    return this.facturas.crearSerie(input);
  }
}
