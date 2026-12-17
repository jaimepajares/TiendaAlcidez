import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

type Tab = 'requisiciones' | 'ordenes' | 'recepciones';

interface Item { id: string; codigo: string; nombre: string; activo: boolean; }

interface RequisicionDetalle {
  id: string;
  itemId: string;
  cantidad: string;
  observaciones: string | null;
}
interface Requisicion {
  id: string;
  fecha: string;
  estado: string;
  observaciones: string | null;
  detalles: RequisicionDetalle[];
}

interface OrdenDetalle {
  id: string;
  itemId: string;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  impuestoId: string | null;
  subtotal: string;
}
interface Orden {
  id: string;
  proveedorId: string;
  fecha: string;
  estado: string;
  monedaCodigo: string;
  observaciones: string | null;
  total: string;
  detalles: OrdenDetalle[];
}

interface Proveedor { id: string; tipoPersona: string; razonSocial: string | null; nombres: string | null; apellidos: string | null; }

function nombreProveedor(p: Proveedor) {
  return p.tipoPersona === 'natural' ? `${p.nombres ?? ''} ${p.apellidos ?? ''}`.trim() : (p.razonSocial ?? p.id);
}

const hoy = () => new Date().toISOString().slice(0, 10);

export function ComprasPage() {
  const [tab, setTab] = useState<Tab>('requisiciones');
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => { void api<Item[]>('/catalogo/items').then(setItems).catch(() => setItems([])); }, []);
  return (
    <div className="pagina">
      <div className="pagina-header">
        <div>
          <h2>Compras</h2>
          <p className="muted">Requisiciones y órdenes de compra (Fase 2).</p>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={tab === 'requisiciones' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('requisiciones')}>Requisiciones</button>
        <button className={tab === 'ordenes' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('ordenes')}>Órdenes</button>
        <button className={tab === 'recepciones' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('recepciones')}>Recepciones</button>
      </div>
      {tab === 'requisiciones' ? <Requisiciones items={items} /> : tab === 'ordenes' ? <Ordenes items={items} /> : <Recepciones items={items} />}
    </div>
  );
}

function ItemSelect({ value, onChange, items }: { value: string; onChange: (v: string) => void; items: Item[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} required>
      <option value="">Seleccionar ítem…</option>
      {items.map((it) => <option key={it.id} value={it.id}>{it.codigo} — {it.nombre}</option>)}
    </select>
  );
}

function Requisiciones({ items }: { items: Item[] }) {
  const [rows, setRows] = useState<Requisicion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [fecha, setFecha] = useState(hoy());
  const [observaciones, setObservaciones] = useState('');
  const [lineas, setLineas] = useState([{ itemId: '', cantidad: '1', observaciones: '' }]);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try { setRows(await api<Requisicion[]>('/compras/requisiciones')); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar requisiciones'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []);

  function setLinea(i: number, k: 'itemId' | 'cantidad' | 'observaciones', v: string) {
    setLineas((ls) => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api('/compras/requisiciones', {
        method: 'POST',
        body: JSON.stringify({
          fecha,
          observaciones: observaciones || undefined,
          detalles: lineas.map((l) => ({ itemId: l.itemId, cantidad: l.cantidad, observaciones: l.observaciones || undefined })),
        }),
      });
      setAviso('Requisición creada.'); setObservaciones(''); setLineas([{ itemId: '', cantidad: '1', observaciones: '' }]); await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al crear requisición'); }
    finally { setGuardando(false); }
  }

  async function accion(id: string, tipo: 'aprobar' | 'anular') {
    setError(null); setAviso(null);
    try { await api(`/compras/requisiciones/${id}/${tipo}`, { method: 'POST' }); setAviso(`Requisición ${tipo === 'aprobar' ? 'aprobada' : 'anulada'}.`); await cargar(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Error en la acción'); }
  }

  return (
    <div className="grid">
      <section className="card">
        <h3>Nueva requisición</h3>
        <form className="form" onSubmit={crear}>
          <div className="fila">
            <label className="campo"><span>Fecha</span><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required /></label>
          </div>
          <label className="campo"><span>Observaciones</span><input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></label>
          <div className="campo">
            <span>Detalle</span>
            {lineas.map((l, i) => (
              <div className="fila" key={i} style={{ marginBottom: 8 }}>
                <ItemSelect items={items} value={l.itemId} onChange={(v) => setLinea(i, 'itemId', v)} />
                <input placeholder="Cantidad" value={l.cantidad} onChange={(e) => setLinea(i, 'cantidad', e.target.value)} required />
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secundario" onClick={() => setLineas((ls) => [...ls, { itemId: '', cantidad: '1', observaciones: '' }])}>+ Línea</button>
              {lineas.length > 1 && <button type="button" className="btn-secundario" onClick={() => setLineas((ls) => ls.slice(0, -1))}>Quitar</button>}
            </div>
          </div>
          <button type="submit" className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear requisición'}</button>
        </form>
        {error && <div className="alerta error" style={{ marginTop: 12 }}>{error}</div>}
        {aviso && <div className="alerta ok" style={{ marginTop: 12 }}>{aviso}</div>}
      </section>
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>Listado</h3>
          <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
        </div>
        {cargando ? <p className="muted">Cargando…</p> : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Estado</th><th>Líneas</th><th>Obs.</th><th>Acciones</th></tr></thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={5} className="muted">Sin requisiciones.</td></tr> : rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.fecha}</td>
                    <td><span className={`badge estado-${r.estado}`}>{r.estado}</span></td>
                    <td>{r.detalles.length}</td>
                    <td className="muted">{r.observaciones || '—'}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      {r.estado === 'borrador' && <button className="btn-secundario" onClick={() => void accion(r.id, 'aprobar')}>Aprobar</button>}
                      {r.estado !== 'anulada' && r.estado !== 'convertida' && <button className="btn-secundario" onClick={() => void accion(r.id, 'anular')}>Anular</button>}
                    </td>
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

function Ordenes({ items }: { items: Item[] }) {
  const [rows, setRows] = useState<Orden[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [form, setForm] = useState({ proveedorId: '', fecha: hoy(), monedaCodigo: 'USD', observaciones: '' });
  const [lineas, setLineas] = useState([{ itemId: '', cantidad: '1', precioUnitario: '0.00', descuento: '0.00' }]);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try {
      const [o, p] = await Promise.all([api<Orden[]>('/compras/ordenes'), api<Proveedor[]>('/proveedores')]);
      setRows(o); setProveedores(p);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar órdenes'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []);

  function setLinea(i: number, k: 'itemId' | 'cantidad' | 'precioUnitario' | 'descuento', v: string) {
    setLineas((ls) => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api('/compras/ordenes', {
        method: 'POST',
        body: JSON.stringify({
          proveedorId: form.proveedorId,
          fecha: form.fecha,
          monedaCodigo: form.monedaCodigo || 'USD',
          observaciones: form.observaciones || undefined,
          detalles: lineas.map((l) => ({ itemId: l.itemId, cantidad: l.cantidad, precioUnitario: l.precioUnitario, descuento: l.descuento || '0' })),
        }),
      });
      setAviso('Orden creada.');
      setForm({ proveedorId: '', fecha: hoy(), monedaCodigo: 'USD', observaciones: '' });
      setLineas([{ itemId: '', cantidad: '1', precioUnitario: '0.00', descuento: '0.00' }]);
      await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al crear orden'); }
    finally { setGuardando(false); }
  }

  async function accion(id: string, tipo: 'aprobar' | 'anular') {
    setError(null); setAviso(null);
    try { await api(`/compras/ordenes/${id}/${tipo}`, { method: 'POST' }); setAviso(`Orden ${tipo === 'aprobar' ? 'aprobada' : 'anulada'}.`); await cargar(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Error en la acción'); }
  }

  return (
    <div className="grid">
      <section className="card">
        <h3>Nueva orden</h3>
        <form className="form" onSubmit={crear}>
          <label className="campo">
            <span>Proveedor</span>
            <select value={form.proveedorId} onChange={(e) => setForm((f) => ({ ...f, proveedorId: e.target.value }))} required>
              <option value="">Seleccionar proveedor…</option>
              {proveedores.map((p) => <option key={p.id} value={p.id}>{nombreProveedor(p)}</option>)}
            </select>
          </label>
          <div className="fila">
            <label className="campo"><span>Fecha</span><input type="date" value={form.fecha} onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))} required /></label>
            <label className="campo"><span>Moneda</span><input value={form.monedaCodigo} onChange={(e) => setForm((f) => ({ ...f, monedaCodigo: e.target.value.toUpperCase() }))} maxLength={3} /></label>
          </div>
          <label className="campo"><span>Observaciones</span><input value={form.observaciones} onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))} /></label>
          <div className="campo">
            <span>Detalle</span>
            {lineas.map((l, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                <ItemSelect items={items} value={l.itemId} onChange={(v) => setLinea(i, 'itemId', v)} />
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
        {error && <div className="alerta error" style={{ marginTop: 12 }}>{error}</div>}
        {aviso && <div className="alerta ok" style={{ marginTop: 12 }}>{aviso}</div>}
      </section>
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>Listado</h3>
          <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
        </div>
        {cargando ? <p className="muted">Cargando…</p> : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Proveedor</th><th>Estado</th><th>Total</th><th>Acciones</th></tr></thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={5} className="muted">Sin órdenes.</td></tr> : rows.map((o) => (
                  <tr key={o.id}>
                    <td>{o.fecha}</td>
                    <td className="muted" title={o.proveedorId}>{o.proveedorId.slice(0, 8)}…</td>
                    <td><span className={`badge estado-${o.estado}`}>{o.estado}</span></td>
                    <td>{o.monedaCodigo} {o.total}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      {o.estado === 'borrador' && <button className="btn-secundario" onClick={() => void accion(o.id, 'aprobar')}>Aprobar</button>}
                      {o.estado !== 'anulada' && o.estado !== 'cerrada' && <button className="btn-secundario" onClick={() => void accion(o.id, 'anular')}>Anular</button>}
                    </td>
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

interface RecepcionDetalle { id: string; ordenDetalleId: string; cantidadRecibida: string; }
interface Recepcion { id: string; ordenId: string; fecha: string; observaciones: string | null; detalles: RecepcionDetalle[]; }

function Recepciones({ items }: { items: Item[] }) {
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [ordenId, setOrdenId] = useState('');
  const [recepciones, setRecepciones] = useState<Recepcion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [fecha, setFecha] = useState(hoy());
  const [observaciones, setObservaciones] = useState('');
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  async function cargarOrdenes() {
    setCargando(true); setError(null);
    try {
      const o = await api<Orden[]>('/compras/ordenes');
      setOrdenes(o);
      if (!ordenId && o.length > 0) setOrdenId(o[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar órdenes'); }
    finally { setCargando(false); }
  }
  async function cargarRecepciones(id: string) {
    if (!id) { setRecepciones([]); return; }
    try { setRecepciones(await api<Recepcion[]>(`/compras/ordenes/${id}/recepciones`)); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar recepciones'); }
  }
  useEffect(() => { void cargarOrdenes(); }, []);
  useEffect(() => { void cargarRecepciones(ordenId); setCantidades({}); }, [ordenId]);

  const orden = ordenes.find((o) => o.id === ordenId);
  const nombreItem = (id: string) => { const it = items.find((i) => i.id === id); return it ? `${it.codigo} — ${it.nombre}` : id.slice(0, 8) + '…'; };
  const recibidoPorLinea = (lineaId: string) => recepciones.flatMap((r) => r.detalles).filter((d) => d.ordenDetalleId === lineaId).reduce((a, d) => a + Number(d.cantidadRecibida), 0);

  async function registrar(e: React.FormEvent) {
    e.preventDefault(); if (!orden) return;
    setGuardando(true); setError(null); setAviso(null);
    try {
      const detalles = orden.detalles
        .map((d) => ({ ordenDetalleId: d.id, cantidadRecibida: (cantidades[d.id] ?? '').trim() }))
        .filter((d) => d.cantidadRecibida !== '' && Number(d.cantidadRecibida) > 0);
      if (detalles.length === 0) { setError('Ingresá al menos una cantidad a recibir.'); return; }
      await api(`/compras/ordenes/${orden.id}/recepciones`, { method: 'POST', body: JSON.stringify({ fecha, observaciones: observaciones || undefined, detalles }) });
      setAviso('Recepción registrada.'); setObservaciones(''); setCantidades({});
      await cargarOrdenes();
      await cargarRecepciones(orden.id);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al registrar recepción'); }
    finally { setGuardando(false); }
  }

  return (
    <div className="grid">
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>Registrar recepción</h3>
          <button className="btn-secundario" onClick={() => { void cargarOrdenes(); void cargarRecepciones(ordenId); }}>Actualizar</button>
        </div>
        {cargando ? <p className="muted">Cargando…</p> : (
          <form className="form" onSubmit={registrar}>
            <label className="campo"><span>Orden de compra</span>
              <select value={ordenId} onChange={(e) => setOrdenId(e.target.value)} required>
                <option value="">Seleccionar orden…</option>
                {ordenes.map((o) => <option key={o.id} value={o.id}>{o.fecha} · {o.id.slice(0, 8)}… · {o.estado} · {o.monedaCodigo} {o.total}</option>)}
              </select>
            </label>
            <div className="fila">
              <label className="campo"><span>Fecha recepción</span><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required /></label>
            </div>
            <label className="campo"><span>Observaciones</span><input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></label>
            {orden && (
              <div className="campo">
                <span>Líneas a recibir</span>
                <div className="tabla-wrap">
                  <table className="tabla">
                    <thead><tr><th>Ítem</th><th>Ordenado</th><th>Recibido</th><th>Pendiente</th><th>Recibir ahora</th></tr></thead>
                    <tbody>
                      {orden.detalles.map((d) => {
                        const rec = recibidoPorLinea(d.id);
                        const pend = Math.max(0, Number(d.cantidad) - rec);
                        return (
                          <tr key={d.id}>
                            <td>{nombreItem(d.itemId)}</td>
                            <td>{d.cantidad}</td>
                            <td>{rec}</td>
                            <td>{pend}</td>
                            <td><input style={{ width: 100 }} placeholder="0" value={cantidades[d.id] ?? ''} onChange={(e) => setCantidades((c) => ({ ...c, [d.id]: e.target.value }))} disabled={pend <= 0} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <button type="submit" className="btn-primario" disabled={guardando || !orden}>{guardando ? 'Guardando…' : 'Registrar recepción'}</button>
          </form>
        )}
        {error && <div className="alerta error" style={{ marginTop: 12 }}>{error}</div>}
        {aviso && <div className="alerta ok" style={{ marginTop: 12 }}>{aviso}</div>}
      </section>

      <section className="card">
        <h3>Recepciones de la orden</h3>
        {!ordenId ? <p className="muted">Seleccioná una orden.</p> : recepciones.length === 0 ? <p className="muted">Sin recepciones registradas.</p> : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Líneas</th><th>Observaciones</th></tr></thead>
              <tbody>
                {recepciones.map((r) => (
                  <tr key={r.id}>
                    <td>{r.fecha}</td>
                    <td>{r.detalles.map((d) => d.cantidadRecibida).join(', ')}</td>
                    <td className="muted">{r.observaciones || '—'}</td>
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
