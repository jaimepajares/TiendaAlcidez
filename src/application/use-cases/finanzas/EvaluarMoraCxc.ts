import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { CatalogRepositoryPort } from '../../ports/CatalogRepositoryPort';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';
import type { FinanzasRepositoryPort } from '../../ports/FinanzasRepositoryPort';

export interface EvaluarMoraCxcInput {
  usuarioId: string;
  /** Fecha de evaluación (YYYY-MM-DD). */
  hoy: string;
}

export interface EvaluarMoraCxcResultado {
  umbralDias: number;
  clientesSuspendidos: string[];
  documentosVencidos: number;
}

function diasEntre(fechaIso: string, hoyIso: string): number {
  const a = new Date(`${fechaIso}T00:00:00Z`).getTime();
  const b = new Date(`${hoyIso}T00:00:00Z`).getTime();
  return Math.floor((b - a) / (24 * 60 * 60 * 1000));
}

/**
 * RN-CLI-03: clientes con facturas vencidas en CxC entran en evaluación de suspensión de crédito.
 * Umbral configurable por parámetro `dias_mora_suspension_credito`.
 */
export class EvaluarMoraCxc {
  constructor(
    private readonly finanzas: FinanzasRepositoryPort,
    private readonly clientes: ClienteRepositoryPort,
    private readonly parametros: CatalogRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
  ) {}

  async ejecutar(input: EvaluarMoraCxcInput): Promise<EvaluarMoraCxcResultado> {
    const param = await this.parametros.obtenerParametro('dias_mora_suspension_credito');
    const umbralDias = Math.max(0, Number(param?.valor ?? '30') || 30);

    const pendientes = await this.finanzas.listarCxcPendientes();
    const vencidos = pendientes.filter((d) => {
      const mora = diasEntre(d.fechaVencimiento, input.hoy);
      return mora >= umbralDias && Number(d.saldoPendiente) > 0;
    });

    const clientesAfectados = [...new Set(vencidos.map((d) => d.clienteId))];
    const suspendidos: string[] = [];

    for (const clienteId of clientesAfectados) {
      const cliente = await this.clientes.buscarPorId(clienteId);
      if (!cliente || !cliente.activo || cliente.estado === 'suspendido') continue;
      const actualizado = await this.clientes.actualizar(cliente.actualizar({ estado: 'suspendido', updatedBy: input.usuarioId }));
      suspendidos.push(actualizado.id);
      await this.auditoria.record({
        actorId: input.usuarioId,
        entidad: 'cliente',
        entidadId: actualizado.id,
        accion: 'suspension_automatica_mora',
        cambios: { estado: { antes: cliente.estado, despues: 'suspendido' }, umbralDias, motivo: 'RN-CLI-03' },
      });
    }

    return { umbralDias, clientesSuspendidos: suspendidos, documentosVencidos: vencidos.length };
  }
}
