import { useState } from 'react';
import { getUsuarioId } from './auth';
import { Header, type Modulo } from './components/Header';
import { LoginPage } from './pages/LoginPage';
import { ClientesPage } from './pages/ClientesPage';
import { ProveedoresPage } from './pages/ProveedoresPage';
import { ComprasPage } from './pages/ComprasPage';
import { FinanzasPage } from './pages/FinanzasPage';
import { CatalogoPage } from './pages/CatalogoPage';
import { VentasPage } from './pages/VentasPage';
import { CotizacionesPage } from './pages/CotizacionesPage';
import { FacturacionPage } from './pages/FacturacionPage';

export function App() {
  const [usuarioId, setUsuarioIdState] = useState<string | null>(getUsuarioId());
  const [modulo, setModulo] = useState<Modulo>('clientes');

  if (!usuarioId) {
    return <LoginPage onLogin={(id) => setUsuarioIdState(id)} />;
  }

  return (
    <div className="app">
      <Header
        usuarioId={usuarioId}
        moduloActual={modulo}
        onNavigate={setModulo}
        onLogout={() => setUsuarioIdState(null)}
      />
      <main className="contenido">
        {modulo === 'clientes' && <ClientesPage />}
        {modulo === 'proveedores' && <ProveedoresPage />}
        {modulo === 'catalogo' && <CatalogoPage />}
        {modulo === 'compras' && <ComprasPage />}
        {modulo === 'cotizaciones' && <CotizacionesPage />}
        {modulo === 'ventas' && <VentasPage />}
        {modulo === 'facturacion' && <FacturacionPage />}
        {modulo === 'finanzas' && <FinanzasPage />}
      </main>
    </div>
  );
}
