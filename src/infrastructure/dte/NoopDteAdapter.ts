import type { DteDocumentoInput, DtePort, DteResultado } from '../../application/ports/DtePort';

/**
 * Adaptador noop de DTE: no transmite a Hacienda, responde contingencia/pending local.
 * Permite que el flujo de venta funcione sin integración real.
 */
export class NoopDteAdapter implements DtePort {
  async transmitir(_input: DteDocumentoInput): Promise<DteResultado> {
    return {
      estado: 'contingencia',
      codigoGeneracion: null,
      selloRecibido: null,
      mensaje: 'Transmisión DTE no configurada (adaptador noop)',
      respuesta: { modo: 'noop' },
    };
  }
}
