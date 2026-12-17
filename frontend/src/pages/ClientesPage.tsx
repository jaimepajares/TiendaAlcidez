import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

type TipoPersona = 'natural' | 'juridica';
type EstadoCliente = 'activo' | 'inactivo' | 'suspendido' | 'bloqueado';

interface Cliente {
  id: string;
  tipoPersona: TipoPersona;
  razonSocial: string | null;
  nombres: string | null;
  apellidos: string | null;
  nombreComercial: string | null;
  nit: string | null;
  nrc: string | null;
  dui: string | null;
  estado: EstadoCliente;
  limiteCredito: string;
  diasPlazo: number;
  activo: boolean;
}

const inicial = {
  tipoPersona: 'natural' as TipoPersona,
  nombres: '',
  apellidos: '',
  razonSocial: '',
  nombreComercial: '',
  nit: '',
  nrc: '',
  dui: '',
  limiteCredito: '0.00',
  diasPlazo: 0,
};

export function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [form, setForm] = useState(inicial);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const data = await api<Cliente[]>('/clientes');
      setClientes(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar clientes');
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
        nombreComercial: form.nombreComercial || undefined,
        nit: form.nit || undefined,
        nrc: form.nrc || undefined,
        dui: form.dui || undefined,
        limiteCredito: form.limiteCredito || '0.00',
        diasPlazo: Number(form.diasPlazo) || 0,
      };
      if (form.tipoPersona === 'natural') {
        payload.nombres = form.nombres;
        payload.apellidos = form.apellidos;
      } else {
        payload.razonSocial = form.razonSocial;
      }
      await api<Cliente>('/clientes', { method: 'POST', body: JSON.stringify(payload) });
      setAviso('Cliente creado correctamente.');
      setForm(inicial);
      await cargar();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Error al crear cliente';
      setError(msg);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="pagina">
      <div className="pagina-header">
        <div>
          <h2>Clientes</h2>
          <p className="muted">Gestión básica de clientes (Fase 1).</p>
        </div>
        <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
      </div>

      {error && <div className="alerta error">{error}</div>}
      {aviso && <div className="alerta ok">{aviso}</div>}

      <div className="grid">
        <section className="card">
          <h3>Nuevo cliente</h3>
          <form className="form" onSubmit={crear}>
            <label className="campo">
              <span>Tipo de persona</span>
              <select value={form.tipoPersona} onChange={(e) => set('tipoPersona', e.target.value as TipoPersona)}>
                <option value="natural">Natural</option>
                <option value="juridica">Jurídica</option>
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
            <label className="campo"><span>Nombre comercial</span><input value={form.nombreComercial} onChange={(e) => set('nombreComercial', e.target.value)} /></label>
            <div className="fila">
              <label className="campo"><span>NIT</span><input value={form.nit} onChange={(e) => set('nit', e.target.value)} /></label>
              <label className="campo"><span>NRC</span><input value={form.nrc} onChange={(e) => set('nrc', e.target.value)} /></label>
              <label className="campo"><span>DUI</span><input value={form.dui} onChange={(e) => set('dui', e.target.value)} /></label>
            </div>
            <div className="fila">
              <label className="campo"><span>Límite crédito</span><input value={form.limiteCredito} onChange={(e) => set('limiteCredito', e.target.value)} /></label>
              <label className="campo"><span>Días plazo</span><input type="number" min={0} value={form.diasPlazo} onChange={(e) => set('diasPlazo', Number(e.target.value))} /></label>
            </div>
            <button type="submit" className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear cliente'}</button>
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
                    <th>Estado</th>
                    <th>Límite</th>
                  </tr>
                </thead>
                <tbody>
                  {clientes.length === 0 ? (
                    <tr><td colSpan={5} className="muted">Sin clientes.</td></tr>
                  ) : clientes.map((c) => (
                    <tr key={c.id}>
                      <td>{c.tipoPersona === 'natural' ? `${c.nombres ?? ''} ${c.apellidos ?? ''}`.trim() : (c.razonSocial ?? '')}
                        {c.nombreComercial ? <div className="muted">{c.nombreComercial}</div> : null}
                      </td>
                      <td>{c.tipoPersona}</td>
                      <td>{c.nit || c.dui || c.nrc || '—'}</td>
                      <td><span className={`badge estado-${c.estado}`}>{c.estado}</span></td>
                      <td>${c.limiteCredito}</td>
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
