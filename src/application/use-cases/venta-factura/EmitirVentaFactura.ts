import type { EmitirVentaFacturaInput, VentaFacturaRepositoryPort } from '../../ports/VentaFacturaRepositoryPort';
import type { VentaFactura } from '../../../domain/entities/VentaFactura';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';

export class EmitirVentaFactura {
  constructor(private readonly facturas: VentaFacturaRepositoryPort) {}
  async ejecutar(input: EmitirVentaFacturaInput): Promise<VentaFactura> {
    try {
      return await this.facturas.emitir(input);
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
