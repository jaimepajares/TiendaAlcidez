import type { FinanzasRepositoryPort } from '../../ports/FinanzasRepositoryPort';

export interface RegistrarPagoCxpInput {
  cxpDocumentoId: string;
  monto: string;
  fecha: string;
  referencia?: string | null;
  medioPago?: string;
  cuentaBancariaId?: string | null;
  actorId?: string | null;
}

export interface RegistrarPagoCxpResultado {
  id: string;
  saldoPendiente: string;
  estado: string;
}

export class RegistrarPagoCxp {
  constructor(private readonly finanzas: FinanzasRepositoryPort) {}

  async ejecutar(input: RegistrarPagoCxpInput): Promise<RegistrarPagoCxpResultado> {
    return this.finanzas.aplicarPagoCxp(input);
  }
}
