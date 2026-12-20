import { CompraFactura, type CrearCompraFacturaInput as CrearEntidadInput } from '../../../domain/entities/CompraFactura';
import { ValidationError } from '../../../domain/errors/ValidationError';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { CompraFacturaRepositoryPort, RegistrarCompraFacturaResultado } from '../../ports/CompraFacturaRepositoryPort';

export interface RegistrarCompraFacturaInput extends Omit<CrearEntidadInput, 'createdBy' | 'updatedBy'> {
  usuarioId: string;
  ordenIds: string[];
}

export class RegistrarCompraFactura {
  constructor(private readonly facturas: CompraFacturaRepositoryPort) {}

  async ejecutar(input: RegistrarCompraFacturaInput): Promise<RegistrarCompraFacturaResultado> {
    if (!input.ordenIds || input.ordenIds.length === 0) {
      throw new ValidationError('La factura debe vincularse a al menos una orden de compra');
    }
    try {
      const factura = CompraFactura.crear({
        ...input,
        createdBy: input.usuarioId,
        updatedBy: input.usuarioId,
      });
      return await this.facturas.registrar(factura, input.ordenIds);
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
