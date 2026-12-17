import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

type TipoPersona = 'natural' | 'juridica';
type EstadoProveedor = 'activo' | 'inactivo' | 'bloqueado';
type TipoPago = 'contado' | 'credito' | 'transferencia' | 'cheque';

interface Proveedor {
  id: string;
  tipoPersona: TipoPersona;
  razonSocial: string | null;
  nombres: string | null;
  apellidos: string | null;
  nit: string | null;
  nrc: string | null;
  tipoPagoPreferido: TipoPago;
  diasPlazo: number;
  monedaCodigo: string;
  estado: EstadoProveedor;
  activo: boolean;
  esAgenteRetencion: boolean;
  esAgentePercepcion: boolean;
}

const inicial = {
  tipoPersona: 'juridica' as TipoPersona,
  nombres: '',
  apellidos: '',
  razonSocial: '',
  nit: '',
  nrc: '',
  tipoPagoPreferido: 'contado' as TipoPago,
  diasPlazo: 0,
  monedaCodigo: 'USD',
};

export function ProveedoresPage() {
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [form, setForm] = useState(inicial);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const data = await api<Proveedor[]>('/proveedores');
      setProveedores(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar proveedores');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { void cargar(); }, []);

  function set<K extends keyof typeof inicial>(k: K, v: (typeof inicial)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    setAviso(null);
    try {
      const payload: Record<string, unknown> = {
        tipoPersona: form.tipoPersona,
        nit: form.nit || undefined,
        nrc: form.nrc || undefined,
        tipoPagoPreferido: form.tipoPagoPreferido,
        diasPlazo: Number(form.diasPlazo) || 0,
        monedaCodigo: form.monedaCodigo || 'USD',
      };
      if (form.tipoPersona === 'natural') {
        payload.nombres = form.nombres;
        payload.apellidos = form.apellidos;
      } else {
        payload.razonSocial = form.razonSocial;
      }
      await api<Proveedor>('/proveedores', { method: 'POST', body: JSON.stringify(payload) });
      setAviso('Proveedor creado correctamente.');
      setForm(inicial);
      await cargar();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Error al crear proveedor';
      setError(msg);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="pagina">
      <div className="pagina-header">
        <div>
          <h2>Proveedores</h2>
          <p className="muted">Gestión básica de proveedores (Fase 1).</p>
        </div>
        <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
      </div>

      {error && <div className="alerta error">{error}</div>}
      {aviso && <div className="alerta ok">{aviso}</div>}

      <div className="grid">
        <section className="card">
          <h3>Nuevo proveedor</h3>
          <form className="form" onSubmit={crear}>
            <label className="campo">
              <span>Tipo de persona</span>
              <select value={form.tipoPersona} onChange={(e) => set('tipoPersona', e.target.value as TipoPersona)}>
                <option value="juridica">Jurídica</option>
                <option value="natural">Natural</option>
              </select>
            </label>
            {form.tipoPersona === 'natural' ? (
              <div className="fila">
                <label className="campo"><span>Nombres</span><input value={form.nombres} onChange={(e) => set('nombres', e.target.value)} required /></label>
                <label className="campo"><span>Apellidos</span><input value={form.apellidos} onChange={(e) => set('apellidos', e.target.value)} required /></label>
              </div>
            ) : (
              <label className="campo"><span>Razón social</span><input value={form.razonSocial} onChange={(e) => set('razonSocial', e.target.value)} required /></label>
            )}
            <div className="fila">
              <label className="campo"><span>NIT</span><input value={form.nit} onChange={(e) => set('nit', e.target.value)} placeholder="0614-XXXXXX-XXX-X" /></label>
              <label className="campo"><span>NRC</span><input value={form.nrc} onChange={(e) => set('nrc', e.target.value)} /></label>
            </div>
            <div className="fila">
              <label className="campo">
                <span>Tipo de pago</span>
                <select value={form.tipoPagoPreferido} onChange={(e) => set('tipoPagoPreferido', e.target.value as TipoPago)}>
                  <option value="contado">Contado</option>
                  <option value="credito">Crédito</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="cheque">Cheque</option>
                </select>
              </label>
              <label className="campo"><span>Días plazo</span><input type="number" min={0} value={form.diasPlazo} onChange={(e) => set('diasPlazo', Number(e.target.value))} /></label>
              <label className="campo"><span>Moneda</span><input value={form.monedaCodigo} onChange={(e) => set('monedaCodigo', e.target.value.toUpperCase())} maxLength={3} /></label>
            </div>
            <button type="submit" className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear proveedor'}</button>
          </form>
        </section>

        <section className="card">
          <h3>Listado</h3>
          {cargando ? <p className="muted">Cargando…</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Tipo</th>
                    <th>Documento</th>
                    <th>Pago</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {proveedores.length === 0 ? (
                    <tr><td colSpan={5} className="muted">Sin proveedores.</td></tr>
                  ) : proveedores.map((p) => (
                    <tr key={p.id}>
                      <td>{p.tipoPersona === 'natural' ? `${p.nombres ?? ''} ${p.apellidos ?? ''}`.trim() : (p.razonSocial ?? '')}</td>
                      <td>{p.tipoPersona}</td>
                      <td>{p.nit || p.nrc || '—'}</td>
                      <td>{p.tipoPagoPreferido}{p.diasPlazo ? ` (${p.diasPlazo} d)` : ''}</td>
                      <td><span className={`badge estado-${p.estado}`}>{p.estado}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
