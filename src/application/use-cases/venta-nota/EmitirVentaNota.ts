import type { EmitirVentaNotaInput, VentaNotaRecord, VentaNotaRepositoryPort } from '../../ports/VentaNotaRepositoryPort';
import { ValidationError } from '../../../domain/errors/ValidationError';

export class EmitirVentaNota {
  constructor(private readonly notas: VentaNotaRepositoryPort) {}

  async ejecutar(input: EmitirVentaNotaInput): Promise<VentaNotaRecord> {
    try {
      return await this.notas.emitir(input);
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }
  }
}
