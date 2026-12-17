import { CompraRecepcion, type CrearCompraRecepcionInput as CrearEntidadInput } from '../../../domain/entities/CompraRecepcion';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { CompraOrdenRepositoryPort } from '../../ports/CompraOrdenRepositoryPort';
import type { CompraRecepcionRepositoryPort } from '../../ports/CompraRecepcionRepositoryPort';

export interface RegistrarCompraRecepcionInput extends Omit<CrearEntidadInput, 'createdBy' | 'updatedBy'> {
  usuarioId: string;
}

export class RegistrarCompraRecepcion {
  constructor(
    private readonly recepciones: CompraRecepcionRepositoryPort,
    private readonly ordenes: CompraOrdenRepositoryPort,
  ) {}

  async ejecutar(input: RegistrarCompraRecepcionInput): Promise<CompraRecepcion> {
    const orden = await this.ordenes.buscarPorId(input.ordenId);
    if (!orden) throw new NotFoundError(`Orden de compra no encontrada: ${input.ordenId}`);
    try {
      const recepcion = CompraRecepcion.crear({
        ...input,
        createdBy: input.usuarioId,
        updatedBy: input.usuarioId,
      });
      return await this.recepciones.registrar(recepcion);
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) throw error;
      throw new ValidationError((error as Error).message);
    }
  }
}
