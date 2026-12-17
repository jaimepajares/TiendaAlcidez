import { useState } from 'react';
import { DEMO_USUARIO_ID, setUsuarioId } from '../auth';

interface Props {
  onLogin: (id: string) => void;
}

export function LoginPage({ onLogin }: Props) {
  const [valor, setValor] = useState(DEMO_USUARIO_ID);
  const [error, setError] = useState<string | null>(null);

  function ingresar(e: React.FormEvent) {
    e.preventDefault();
    const id = valor.trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      setError('Ingresa un UUID válido (x-usuario-id).');
      return;
    }
    setUsuarioId(id);
    onLogin(id);
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={ingresar}>
        <div className="logo logo-grande">TA</div>
        <h1>TiendaAlcidez ERP</h1>
        <p className="muted">Ingresa con tu ID de usuario (RBAC). Para desarrollo se usa el usuario demo sembrado.</p>
        <label className="campo">
          <span>ID de usuario (UUID)</span>
          <input value={valor} onChange={(e) => setValor(e.target.value)} placeholder={DEMO_USUARIO_ID} />
        </label>
        {error && <div className="alerta error">{error}</div>}
        <button type="submit" className="btn-primario">Entrar</button>
      </form>
    </div>
  );
}
