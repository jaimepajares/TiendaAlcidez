import { VentaCotizacion, type CrearVentaCotizacionInput as CrearEntidadInput } from '../../../domain/entities/VentaCotizacion';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';
import type { VentaCotizacionRepositoryPort } from '../../ports/VentaCotizacionRepositoryPort';

export interface CrearVentaCotizacionInput extends Omit<CrearEntidadInput, 'createdBy' | 'updatedBy'> {
  usuarioId: string;
}

export class CrearVentaCotizacion {
  constructor(private readonly cotizaciones: VentaCotizacionRepositoryPort, private readonly clientes: ClienteRepositoryPort) {}
  async ejecutar(input: CrearVentaCotizacionInput): Promise<VentaCotizacion> {
    const cliente = await this.clientes.buscarPorId(input.clienteId);
    if (!cliente) throw new NotFoundError(`Cliente no encontrado: ${input.clienteId}`);
    try {
      const cotizacion = VentaCotizacion.crear({ ...input, createdBy: input.usuarioId, updatedBy: input.usuarioId });
      return this.cotizaciones.crear(cotizacion);
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
