import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

type Tab = 'cxc' | 'cxp';

interface AgingItem {
  id: string;
  clienteId: string;
  facturaId: string | null;
  fechaEmision: string;
  fechaVencimiento: string;
  monedaCodigo: string;
  montoTotal: string;
  saldoPendiente: string;
  estado: string;
  diasMora: number;
}

interface CxpItem {
  id: string;
  proveedorId: string;
  facturaId: string;
  fechaVencimiento: string;
  montoTotal: string;
  saldoPendiente: string;
  estado: string;
}

interface ProveedorCuenta {
  id: string;
  bancoId: string;
  tipoCuenta: string;
  numeroCuenta: string;
  titular: string;
  monedaCodigo: string;
  homologada: boolean;
  esPrincipal: boolean;
}

interface ProveedorDetalle {
  id: string;
  razonSocial: string | null;
  nombres: string | null;
  apellidos: string | null;
  tipoPersona: string;
  cuentasBancarias: ProveedorCuenta[];
}

const hoy = () => new Date().toISOString().slice(0, 10);

export function FinanzasPage() {
  const [tab, setTab] = useState<Tab>('cxc');
  return (
    <div className="pagina">
      <div className="pagina-header">
        <div>
          <h2>Finanzas</h2>
          <p className="muted">Cuentas por cobrar y pagar (Fase 4).</p>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={tab === 'cxc' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('cxc')}>CxC (Cobros)</button>
        <button className={tab === 'cxp' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('cxp')}>CxP (Pagos)</button>
      </div>
      {tab === 'cxc' ? <CxcPanel /> : <CxpPanel />}
    </div>
  );
}

function CxcPanel() {
  const [corte, setCorte] = useState(hoy());
  const [items, setItems] = useState<AgingItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [docId, setDocId] = useState('');
  const [monto, setMonto] = useState('');
  const [referencia, setReferencia] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try {
      const data = await api<AgingItem[]>(`/finanzas/cxc/aging?hoy=${encodeURIComponent(corte)}`);
      setItems(data);
      if (!docId && data.length > 0) setDocId(data[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar aging CxC'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function evaluarMora() {
    setError(null); setAviso(null);
    try {
      const r = await api<{ umbralDias: number; clientesSuspendidos: string[]; documentosVencidos: number }>('/finanzas/cxc/evaluar-mora', {
        method: 'POST', body: JSON.stringify({ hoy: corte }),
      });
      setAviso(`Mora evaluada (umbral ${r.umbralDias} días). Vencidos: ${r.documentosVencidos}. Clientes suspendidos: ${r.clientesSuspendidos.length}.`);
      await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al evaluar mora'); }
  }

  async function registrarCobro(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api('/finanzas/cxc/cobros', { method: 'POST', body: JSON.stringify({ cxcDocumentoId: docId, monto, fecha: corte, referencia: referencia || undefined }) });
      setAviso('Cobro registrado.'); setMonto(''); setReferencia(''); await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al registrar cobro'); }
    finally { setGuardando(false); }
  }

  return (
    <div className="grid">
      <section className="card">
        <h3>Registrar cobro</h3>
        <form className="form" onSubmit={registrarCobro}>
          <label className="campo"><span>Documento CxC</span>
            <select value={docId} onChange={(e) => setDocId(e.target.value)} required>
              <option value="">Seleccionar documento…</option>
              {items.map((d) => <option key={d.id} value={d.id}>{d.id.slice(0, 8)}… · saldo {d.monedaCodigo} {d.saldoPendiente} · mora {d.diasMora}d</option>)}
            </select>
          </label>
          <div className="fila">
            <label className="campo"><span>Monto</span><input value={monto} onChange={(e) => setMonto(e.target.value)} required placeholder="0.00" /></label>
            <label className="campo"><span>Fecha</span><input type="date" value={corte} onChange={(e) => setCorte(e.target.value)} required /></label>
          </div>
          <label className="campo"><span>Referencia</span><input value={referencia} onChange={(e) => setReferencia(e.target.value)} /></label>
          <button type="submit" className="btn-primario" disabled={guardando || !docId}>{guardando ? 'Guardando…' : 'Registrar cobro'}</button>
        </form>
        <div style={{ marginTop: 12 }}>
          <button className="btn-secundario" type="button" onClick={() => void evaluarMora()}>Evaluar mora (RN-CLI-03)</button>
        </div>
        {error && <div className="alerta error" style={{ marginTop: 12 }}>{error}</div>}
        {aviso && <div className="alerta ok" style={{ marginTop: 12 }}>{aviso}</div>}
      </section>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h3>Aging CxC</h3>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="date" value={corte} onChange={(e) => setCorte(e.target.value)} />
            <button className="btn-secundario" onClick={() => void cargar()}>Consultar</button>
          </div>
        </div>
        {cargando ? <p className="muted">Cargando…</p> : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Documento</th><th>Cliente</th><th>Vence</th><th>Mora</th><th>Saldo</th><th>Estado</th></tr></thead>
              <tbody>
                {items.length === 0 ? <tr><td colSpan={6} className="muted">Sin CxC pendientes.</td></tr> : items.map((d) => (
                  <tr key={d.id}>
                    <td title={d.id}>{d.id.slice(0, 8)}…</td>
                    <td className="muted" title={d.clienteId}>{d.clienteId.slice(0, 8)}…</td>
                    <td>{d.fechaVencimiento}</td>
                    <td>{d.diasMora} días</td>
                    <td>{d.monedaCodigo} {d.saldoPendiente}</td>
                    <td><span className={`badge estado-${d.estado === 'pendiente' ? 'suspendido' : d.estado === 'pagado' ? 'activo' : 'bloqueado'}`}>{d.estado}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function CxpPanel() {
  const [items, setItems] = useState<CxpItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [docId, setDocId] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [medioPago, setMedioPago] = useState('efectivo');
  const [cuentaBancariaId, setCuentaBancariaId] = useState('');
  const [cuentas, setCuentas] = useState<ProveedorCuenta[]>([]);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try {
      const data = await api<CxpItem[]>('/finanzas/cxp/pendientes');
      setItems(data);
      if (!docId && data.length > 0) setDocId(data[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar CxP'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const doc = items.find((d) => d.id === docId);
    if (!doc) { setCuentas([]); setCuentaBancariaId(''); return; }
    void (async () => {
      try {
        const prov = await api<ProveedorDetalle>(`/proveedores/${doc.proveedorId}`);
        const hom = (prov.cuentasBancarias ?? []).filter((c) => c.homologada);
        setCuentas(hom);
        setCuentaBancariaId((prev) => hom.some((c) => c.id === prev) ? prev : (hom[0]?.id ?? ''));
      } catch { setCuentas([]); }
    })();
  }, [docId, items]);

  async function registrarPago(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api('/finanzas/cxp/pagos', {
        method: 'POST',
        body: JSON.stringify({
          cxpDocumentoId: docId,
          monto,
          fecha,
          medioPago,
          cuentaBancariaId: medioPago === 'transferencia' ? (cuentaBancariaId || undefined) : undefined,
        }),
      });
      setAviso('Pago registrado.'); setMonto(''); await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al registrar pago'); }
    finally { setGuardando(false); }
  }

  const docSeleccionado = items.find((d) => d.id === docId);

  return (
    <div className="grid">
      <section className="card">
        <h3>Registrar pago</h3>
        <form className="form" onSubmit={registrarPago}>
          <label className="campo"><span>Documento CxP</span>
            <select value={docId} onChange={(e) => setDocId(e.target.value)} required>
              <option value="">Seleccionar documento…</option>
              {items.map((d) => <option key={d.id} value={d.id}>{d.id.slice(0, 8)}… · saldo {d.saldoPendiente} · vence {d.fechaVencimiento}</option>)}
            </select>
          </label>
          {docSeleccionado && <p className="muted" style={{ margin: 0 }}>Proveedor: {docSeleccionado.proveedorId.slice(0, 8)}…</p>}
          <div className="fila">
            <label className="campo"><span>Monto</span><input value={monto} onChange={(e) => setMonto(e.target.value)} required placeholder="0.00" /></label>
            <label className="campo"><span>Fecha</span><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required /></label>
          </div>
          <label className="campo"><span>Medio de pago</span>
            <select value={medioPago} onChange={(e) => setMedioPago(e.target.value)}>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="cheque">Cheque</option>
            </select>
          </label>
          {medioPago === 'transferencia' && (
            <label className="campo"><span>Cuenta bancaria homologada (RN-PROV-02)</span>
              <select value={cuentaBancariaId} onChange={(e) => setCuentaBancariaId(e.target.value)} required>
                <option value="">Seleccionar cuenta…</option>
                {cuentas.map((c) => <option key={c.id} value={c.id}>{c.titular} · {c.numeroCuenta} ({c.monedaCodigo})</option>)}
              </select>
              {cuentas.length === 0 && <span className="muted">Este proveedor no tiene cuentas homologadas.</span>}
            </label>
          )}
          <button type="submit" className="btn-primario" disabled={guardando || !docId}>{guardando ? 'Guardando…' : 'Registrar pago'}</button>
        </form>
        {error && <div className="alerta error" style={{ marginTop: 12 }}>{error}</div>}
        {aviso && <div className="alerta ok" style={{ marginTop: 12 }}>{aviso}</div>}
      </section>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>CxP pendientes</h3>
          <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
        </div>
        {cargando ? <p className="muted">Cargando…</p> : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Documento</th><th>Proveedor</th><th>Vence</th><th>Saldo</th><th>Estado</th></tr></thead>
              <tbody>
                {items.length === 0 ? <tr><td colSpan={5} className="muted">Sin CxP pendientes.</td></tr> : items.map((d) => (
                  <tr key={d.id}>
                    <td title={d.id}>{d.id.slice(0, 8)}…</td>
                    <td className="muted" title={d.proveedorId}>{d.proveedorId.slice(0, 8)}…</td>
                    <td>{d.fechaVencimiento}</td>
                    <td>{d.saldoPendiente}</td>
                    <td><span className={`badge estado-${d.estado === 'pendiente' ? 'suspendido' : d.estado === 'pagado' ? 'activo' : 'bloqueado'}`}>{d.estado}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
