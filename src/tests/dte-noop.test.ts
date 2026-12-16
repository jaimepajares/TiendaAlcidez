import { describe, expect, it } from 'vitest';
import { NoopDteAdapter } from '../infrastructure/dte/NoopDteAdapter';

describe('NoopDteAdapter', () => {
  it('responde en contingencia sin transmitir', async () => {
    const adapter = new NoopDteAdapter();
    const res = await adapter.transmitir({ documentoTipo: 'venta_factura', documentoId: '00000000-0000-0000-0000-000000000001', payload: { total: 10 } });
    expect(res.estado).toBe('contingencia');
    expect(res.selloRecibido).toBeNull();
    expect(res.mensaje).toMatch(/noop/i);
  });
});
