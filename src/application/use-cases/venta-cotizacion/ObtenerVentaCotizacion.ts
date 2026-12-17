import type { VentaCotizacion } from '../../../domain/entities/VentaCotizacion';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { VentaCotizacionRepositoryPort } from '../../ports/VentaCotizacionRepositoryPort';

export class ObtenerVentaCotizacion {
  constructor(private readonly cotizaciones: VentaCotizacionRepositoryPort) {}
  async ejecutar(id: string): Promise<VentaCotizacion> {
    const c = await this.cotizaciones.buscarPorId(id);
    if (!c) throw new NotFoundError(`Cotización no encontrada: ${id}`);
    return c;
  }
}
