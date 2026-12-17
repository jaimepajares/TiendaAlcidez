import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

interface Item { id: string; codigo: string; nombre: string; }
interface Cliente { id: string; tipoPersona: string; razonSocial: string | null; nombres: string | null; apellidos: string | null; nombreComercial: string | null; }
interface OrdenDetalle { id: string; itemId: string; cantidad: string; precioUnitario: string; descuento: string; subtotal: string; }
interface VentaOrden { id: string; clienteId: string; fecha: string; estado: string; tipoPago: string; monedaCodigo: string; total: string; observaciones: string | null; detalles: OrdenDetalle[]; }

function nombreCliente(c: Cliente) {
  const n = c.tipoPersona === 'natural' ? `${c.nombres ?? ''} ${c.apellidos ?? ''}`.trim() : (c.razonSocial ?? '');
  return n || c.id;
}
const hoy = () => new Date().toISOString().slice(0, 10);

export function VentasPage() {
  const [ordenes, setOrdenes] = useState<VentaOrden[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [form, setForm] = useState({ clienteId: '', fecha: hoy(), tipoPago: 'contado', monedaCodigo: 'USD', observaciones: '' });
  const [lineas, setLineas] = useState([{ itemId: '', cantidad: '1', precioUnitario: '0.00', descuento: '0.00' }]);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try {
      const [o, c, i] = await Promise.all([api<VentaOrden[]>('/ventas/ordenes'), api<Cliente[]>('/clientes'), api<Item[]>('/catalogo/items')]);
      setOrdenes(o); setClientes(c); setItems(i);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar ventas'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []);

  function setLinea(i: number, k: 'itemId' | 'cantidad' | 'precioUnitario' | 'descuento', v: string) {
    setLineas((ls) => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api('/ventas/ordenes', {
        method: 'POST',
        body: JSON.stringify({
          clienteId: form.clienteId,
          fecha: form.fecha,
          tipoPago: form.tipoPago,
          monedaCodigo: form.monedaCodigo || 'USD',
          observaciones: form.observaciones || undefined,
          detalles: lineas.map((l) => ({ itemId: l.itemId, cantidad: l.cantidad, precioUnitario: l.precioUnitario, descuento: l.descuento || '0' })),
        }),
      });
      setAviso('Orden de venta creada.');
      setForm({ clienteId: '', fecha: hoy(), tipoPago: 'contado', monedaCodigo: 'USD', observaciones: '' });
      setLineas([{ itemId: '', cantidad: '1', precioUnitario: '0.00', descuento: '0.00' }]);
      await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al crear orden de venta'); }
    finally { setGuardando(false); }
  }

  async function accion(id: string, tipo: 'confirmar' | 'anular') {
    setError(null); setAviso(null);
    try { await api(`/ventas/ordenes/${id}/${tipo}`, { method: 'POST' }); setAviso(`Orden ${tipo === 'confirmar' ? 'confirmada' : 'anulada'}.`); await cargar(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Error en la acción'); }
  }

  const nombreClientePorId = (id: string) => { const c = clientes.find((x) => x.id === id); return c ? nombreCliente(c) : id.slice(0, 8) + '…'; };

  return (
    <div className="pagina">
      <div className="pagina-header">
        <div><h2>Ventas</h2><p className="muted">Órdenes de venta (Fase 3).</p></div>
        <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
      </div>
      {error && <div className="alerta error">{error}</div>}
      {aviso && <div className="alerta ok">{aviso}</div>}
      <div className="grid">
        <section className="card">
          <h3>Nueva orden de venta</h3>
          <form className="form" onSubmit={crear}>
            <label className="campo"><span>Cliente</span>
              <select value={form.clienteId} onChange={(e) => setForm((f) => ({ ...f, clienteId: e.target.value }))} required>
                <option value="">Seleccionar cliente…</option>
                {clientes.map((c) => <option key={c.id} value={c.id}>{nombreCliente(c)}</option>)}
              </select>
            </label>
            <div className="fila">
              <label className="campo"><span>Fecha</span><input type="date" value={form.fecha} onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))} required /></label>
              <label className="campo"><span>Tipo pago</span>
                <select value={form.tipoPago} onChange={(e) => setForm((f) => ({ ...f, tipoPago: e.target.value }))}>
                  <option value="contado">Contado</option>
                  <option value="credito">Crédito</option>
                </select>
              </label>
              <label className="campo"><span>Moneda</span><input value={form.monedaCodigo} onChange={(e) => setForm((f) => ({ ...f, monedaCodigo: e.target.value.toUpperCase() }))} maxLength={3} /></label>
            </div>
            <label className="campo"><span>Observaciones</span><input value={form.observaciones} onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))} /></label>
            <div className="campo">
              <span>Detalle</span>
              {lineas.map((l, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                  <select value={l.itemId} onChange={(e) => setLinea(i, 'itemId', e.target.value)} required>
                    <option value="">Ítem…</option>
                    {items.map((it) => <option key={it.id} value={it.id}>{it.codigo} — {it.nombre}</option>)}
                  </select>
                  <input placeholder="Cant." value={l.cantidad} onChange={(e) => setLinea(i, 'cantidad', e.target.value)} required />
                  <input placeholder="Precio" value={l.precioUnitario} onChange={(e) => setLinea(i, 'precioUnitario', e.target.value)} required />
                  <input placeholder="Desc." value={l.descuento} onChange={(e) => setLinea(i, 'descuento', e.target.value)} />
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-secundario" onClick={() => setLineas((ls) => [...ls, { itemId: '', cantidad: '1', precioUnitario: '0.00', descuento: '0.00' }])}>+ Línea</button>
                {lineas.length > 1 && <button type="button" className="btn-secundario" onClick={() => setLineas((ls) => ls.slice(0, -1))}>Quitar</button>}
              </div>
            </div>
            <button type="submit" className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear orden'}</button>
          </form>
        </section>

        <section className="card">
          <h3>Órdenes</h3>
          {cargando ? <p className="muted">Cargando…</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Cliente</th><th>Pago</th><th>Estado</th><th>Total</th><th>Acciones</th></tr></thead>
                <tbody>
                  {ordenes.length === 0 ? <tr><td colSpan={6} className="muted">Sin órdenes de venta.</td></tr> : ordenes.map((o) => (
                    <tr key={o.id}>
                      <td>{o.fecha}</td>
                      <td className="muted">{nombreClientePorId(o.clienteId)}</td>
                      <td>{o.tipoPago}</td>
                      <td><span className={`badge estado-${o.estado === 'confirmada' ? 'activo' : o.estado === 'anulada' ? 'bloqueado' : 'suspendido'}`}>{o.estado}</span></td>
                      <td>{o.monedaCodigo} {o.total}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        {o.estado === 'borrador' && <button className="btn-secundario" onClick={() => void accion(o.id, 'confirmar')}>Confirmar</button>}
                        {(o.estado === 'borrador' || o.estado === 'confirmada') && <button className="btn-secundario" onClick={() => void accion(o.id, 'anular')}>Anular</button>}
                      </td>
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
