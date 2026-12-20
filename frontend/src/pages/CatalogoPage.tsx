import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

interface Item {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

interface ListaPrecio {
  id: string;
  nombre: string;
  monedaCodigo: string;
  esDefault: boolean;
  activo: boolean;
}

interface DetallePrecio {
  id: string;
  listaPrecioId: string;
  itemId: string;
  precioUnitario: string;
}

const inicial = { codigo: '', nombre: '', descripcion: '' };
const inicialPrecio = { itemId: '', precioUnitario: '' };

export function CatalogoPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [listas, setListas] = useState<ListaPrecio[]>([]);
  const [listaId, setListaId] = useState('');
  const [detalles, setDetalles] = useState<DetallePrecio[]>([]);
  const [precioForm, setPrecioForm] = useState(inicialPrecio);
  const [tab, setTab] = useState<'items' | 'listas'>('items');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [form, setForm] = useState(inicial);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try {
      const [its, ls] = await Promise.all([
        api<Item[]>('/catalogo/items?includeInactive=true'),
        api<ListaPrecio[]>('/catalogo/listas-precio'),
      ]);
      setItems(its); setListas(ls);
      setListaId((actual) => actual || (ls.find((l) => l.esDefault)?.id ?? ls[0]?.id ?? ''));
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []);

  async function cargarDetalles(id: string) {
    if (!id) { setDetalles([]); return; }
    try { setDetalles(await api<DetallePrecio[]>(`/catalogo/listas-precio/${id}/detalles`)); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar los precios'); }
  }
  useEffect(() => { void cargarDetalles(listaId); }, [listaId]);

  async function crear(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api<Item>('/catalogo/items', {
        method: 'POST',
        body: JSON.stringify({ codigo: form.codigo, nombre: form.nombre, descripcion: form.descripcion || undefined }),
      });
      setAviso('Ítem creado.'); setForm(inicial); await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al crear ítem'); }
    finally { setGuardando(false); }
  }

  async function toggleActivo(item: Item) {
    setError(null); setAviso(null);
    try {
      await api<Item>(`/catalogo/items/${item.id}`, { method: 'PATCH', body: JSON.stringify({ activo: !item.activo }) });
      await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al actualizar ítem'); }
  }

  async function seleccionarItem(itemId: string) {
    setPrecioForm({ itemId, precioUnitario: '' }); setError(null); setAviso(null);
    if (!listaId || !itemId) return;
    try {
      const detalle = await api<DetallePrecio>(`/catalogo/listas-precio/${listaId}/detalles/${itemId}`);
      setPrecioForm((p) => ({ ...p, precioUnitario: detalle.precioUnitario }));
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) {
        setError(e instanceof Error ? e.message : 'No se pudo consultar el precio');
      }
    }
  }

  async function guardarPrecio(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api<DetallePrecio>(`/catalogo/listas-precio/${listaId}/detalles`, {
        method: 'PUT',
        body: JSON.stringify({ itemId: precioForm.itemId, precioUnitario: precioForm.precioUnitario }),
      });
      setAviso('Precio guardado.'); await cargarDetalles(listaId);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al guardar precio'); }
    finally { setGuardando(false); }
  }

  function itemPorId(id: string) {
    return items.find((it) => it.id === id);
  }

  return (
    <div className="pagina">
      <div className="pagina-header">
        <div>
          <h2>Catálogo</h2>
          <p className="muted">Ítems / productos y listas de precios (base para compras y ventas).</p>
        </div>
        <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
      </div>

      {error && <div className="alerta error">{error}</div>}
      {aviso && <div className="alerta ok">{aviso}</div>}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={tab === 'items' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('items')}>Ítems</button>
        <button className={tab === 'listas' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('listas')}>Listas de precio</button>
      </div>

      {tab === 'items' ? (
        <div className="grid">
          <section className="card">
            <h3>Nuevo ítem</h3>
            <form className="form" onSubmit={crear}>
              <label className="campo"><span>Código</span><input value={form.codigo} onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))} required /></label>
              <label className="campo"><span>Nombre</span><input value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} required /></label>
              <label className="campo"><span>Descripción</span><input value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} /></label>
              <button type="submit" className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear ítem'}</button>
            </form>
          </section>

          <section className="card">
            <h3>Ítems</h3>
            {cargando ? <p className="muted">Cargando…</p> : (
              <div className="tabla-wrap">
                <table className="tabla">
                  <thead><tr><th>Código</th><th>Nombre</th><th>Estado</th><th>Acción</th></tr></thead>
                  <tbody>
                    {items.length === 0 ? <tr><td colSpan={4} className="muted">Sin ítems.</td></tr> : items.map((it) => (
                      <tr key={it.id}>
                        <td>{it.codigo}</td>
                        <td>{it.nombre}{it.descripcion ? <div className="muted">{it.descripcion}</div> : null}</td>
                        <td><span className={`badge estado-${it.activo ? 'activo' : 'inactivo'}`}>{it.activo ? 'activo' : 'inactivo'}</span></td>
                        <td><button className="btn-secundario" onClick={() => void toggleActivo(it)}>{it.activo ? 'Desactivar' : 'Activar'}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid">
          <section className="card">
            <h3>Listas de precio</h3>
            {listas.length === 0 ? <p className="muted">No hay listas de precio configuradas.</p> : (
              <div className="tabla-wrap">
                <table className="tabla">
                  <thead><tr><th>Nombre</th><th>Moneda</th><th>Default</th><th>Estado</th><th>Acción</th></tr></thead>
                  <tbody>
                    {listas.map((l) => (
                      <tr key={l.id}>
                        <td>{l.nombre}</td>
                        <td>{l.monedaCodigo}</td>
                        <td>{l.esDefault ? 'sí' : '—'}</td>
                        <td><span className={`badge estado-${l.activo ? 'activo' : 'inactivo'}`}>{l.activo ? 'activo' : 'inactivo'}</span></td>
                        <td><button className="btn-secundario" onClick={() => { setListaId(l.id); setPrecioForm(inicialPrecio); setError(null); setAviso(null); }}>Ver precios</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <h3>Precios por ítem</h3>
            <label className="campo"><span>Lista</span>
              <select value={listaId} onChange={(e) => { setListaId(e.target.value); setPrecioForm(inicialPrecio); }}>
                <option value="">Seleccionar lista…</option>
                {listas.map((l) => <option key={l.id} value={l.id}>{l.nombre} · {l.monedaCodigo}</option>)}
              </select>
            </label>
            {!listaId ? <p className="muted">Elegí una lista para ver y cargar sus precios.</p> : (
              <>
                <form className="form" onSubmit={guardarPrecio}>
                  <label className="campo"><span>Ítem</span>
                    <select value={precioForm.itemId} onChange={(e) => void seleccionarItem(e.target.value)} required>
                      <option value="">Seleccionar ítem…</option>
                      {items.map((it) => <option key={it.id} value={it.id}>{it.codigo} · {it.nombre}</option>)}
                    </select>
                  </label>
                  <label className="campo"><span>Precio unitario</span>
                    <input value={precioForm.precioUnitario} onChange={(e) => setPrecioForm((p) => ({ ...p, precioUnitario: e.target.value }))} placeholder="0.0000" required />
                  </label>
                  <button type="submit" className="btn-primario" disabled={guardando || !precioForm.itemId || !precioForm.precioUnitario}>
                    {guardando ? 'Guardando…' : 'Guardar precio'}
                  </button>
                </form>
                <p className="muted">Al elegir un ítem se consulta su precio actual en esta lista.</p>
                {detalles.length === 0 ? <p className="muted">Sin precios en esta lista.</p> : (
                  <div className="tabla-wrap">
                    <table className="tabla">
                      <thead><tr><th>Ítem</th><th>Precio unitario</th></tr></thead>
                      <tbody>
                        {detalles.map((d) => {
                          const it = itemPorId(d.itemId);
                          return (
                            <tr key={d.id}>
                              <td>{it ? `${it.codigo} · ${it.nombre}` : d.itemId.slice(0, 8)}</td>
                              <td>{d.precioUnitario}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
