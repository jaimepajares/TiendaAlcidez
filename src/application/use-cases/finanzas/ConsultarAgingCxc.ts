import type { AgingCxcItem, FinanzasRepositoryPort } from '../../ports/FinanzasRepositoryPort';

export interface ConsultarAgingCxcInput {
  /** Fecha de corte (YYYY-MM-DD). */
  hoy: string;
}

function diasEntre(fechaIso: string, hoyIso: string): number {
  const a = new Date(`${fechaIso}T00:00:00Z`).getTime();
  const b = new Date(`${hoyIso}T00:00:00Z`).getTime();
  return Math.floor((b - a) / (24 * 60 * 60 * 1000));
}

export class ConsultarAgingCxc {
  constructor(private readonly finanzas: FinanzasRepositoryPort) {}

  async ejecutar(input: ConsultarAgingCxcInput): Promise<AgingCxcItem[]> {
    const pendientes = await this.finanzas.listarCxcPendientes();
    return pendientes
      .map((d) => ({ ...d, diasMora: Math.max(0, diasEntre(d.fechaVencimiento, input.hoy)) }))
      .sort((a, b) => b.diasMora - a.diasMora || a.fechaVencimiento.localeCompare(b.fechaVencimiento));
  }
}
