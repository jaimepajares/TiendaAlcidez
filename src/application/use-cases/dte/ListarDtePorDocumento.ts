import type { DteTransmisionRecord, DteTransmisionRepositoryPort } from '../../ports/DteTransmisionRepositoryPort';

export interface ListarDtePorDocumentoInput {
  documentoTipo: string;
  documentoId: string;
}

export class ListarDtePorDocumento {
  constructor(private readonly transmisiones: DteTransmisionRepositoryPort) {}

  async ejecutar(input: ListarDtePorDocumentoInput): Promise<DteTransmisionRecord[]> {
    return this.transmisiones.listarPorDocumento(input.documentoTipo, input.documentoId);
  }
}
