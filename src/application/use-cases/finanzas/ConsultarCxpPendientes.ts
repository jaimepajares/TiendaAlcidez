import type { FinanzasRepositoryPort } from '../../ports/FinanzasRepositoryPort';

export interface CxpPendienteItem {
  id: string;
  proveedorId: string;
  facturaId: string;
  fechaVencimiento: string;
  montoTotal: string;
  saldoPendiente: string;
  estado: string;
}

export class ConsultarCxpPendientes {
  constructor(private readonly finanzas: FinanzasRepositoryPort) {}

  async ejecutar(): Promise<CxpPendienteItem[]> {
    return this.finanzas.listarCxpPendientes();
  }
}
