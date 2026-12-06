import type { VentaCotizacion } from '../../domain/entities/VentaCotizacion';
export interface VentaCotizacionRepositoryPort {
  crear(cotizacion: VentaCotizacion): Promise<VentaCotizacion>;
  actualizar(cotizacion: VentaCotizacion): Promise<VentaCotizacion>;
  buscarPorId(id: string): Promise<VentaCotizacion | null>;
  listar(): Promise<VentaCotizacion[]>;
}
