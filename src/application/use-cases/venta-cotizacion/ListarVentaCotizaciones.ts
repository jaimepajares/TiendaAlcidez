import type { VentaCotizacion } from '../../../domain/entities/VentaCotizacion';
import type { VentaCotizacionRepositoryPort } from '../../ports/VentaCotizacionRepositoryPort';

export class ListarVentaCotizaciones {
  constructor(private readonly cotizaciones: VentaCotizacionRepositoryPort) {}
  async ejecutar(): Promise<VentaCotizacion[]> { return this.cotizaciones.listar(); }
}
