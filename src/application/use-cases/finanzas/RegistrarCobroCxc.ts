import type { CxcDocumentoResumen, FinanzasRepositoryPort } from '../../ports/FinanzasRepositoryPort';

export interface RegistrarCobroCxcInput {
  cxcDocumentoId: string;
  monto: string;
  fecha: string;
  referencia?: string | null;
  actorId?: string | null;
}

export class RegistrarCobroCxc {
  constructor(private readonly finanzas: FinanzasRepositoryPort) {}

  async ejecutar(input: RegistrarCobroCxcInput): Promise<CxcDocumentoResumen> {
    return this.finanzas.aplicarCobroCxc(input);
  }
}
