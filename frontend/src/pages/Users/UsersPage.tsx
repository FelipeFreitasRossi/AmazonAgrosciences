import { useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Plus, ShieldCheck, UserCog, Users as UsersIcon } from 'lucide-react';
import HelpPanel from '@/components/ui/HelpPanel.tsx';
import EmptyState from '@/components/ui/EmptyState.tsx';
import Modal from '@/components/ui/Modal.tsx';
import PageHeader from '@/components/ui/PageHeader.tsx';
import { useAuth } from '@/contexts/AuthContext.tsx';
import { useToast } from '@/contexts/ToastContext.tsx';
import { useFetch } from '@/hooks/useFetch.ts';
import { ApiError } from '@/services/api.ts';
import { userService } from '@/services/authService.ts';
import type { Role, User } from '@/types/inventory.ts';
import { formatRelative } from '@/utils/format.ts';

export const ROLE_LABEL: Record<Role, string> = { admin: 'Administrador', funcionario: 'Funcionário' };

export default function UsersPage() {
  const toast = useToast();
  const { user: me } = useAuth();
  const readOnly = Boolean(me?.is_demo);
  const { data, error, loading, reload } = useFetch((signal) => userService.list(signal), []);
  const [editing, setEditing] = useState<User | null | undefined>(undefined); // undefined = fechado, null = novo

  return (
    <>
      <PageHeader
        eyebrow="Cadastros"
        icon={UsersIcon}
        title="Usuários"
        description="Quem pode entrar no sistema e o que cada um pode fazer. Toda operação no estoque fica registrada com o nome de quem fez."
        actions={
          !readOnly && (
            <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}>
              <Plus size={17} /> Novo usuário
            </button>
          )
        }
      />

      {readOnly && (
        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          Você está na conta de demonstração: pode ver os usuários, mas criar e alterar acessos fica só com o administrador.
        </div>
      )}

      <HelpPanel
        id="usuarios"
        title="Perfis de acesso"
        steps={[
          <>
            <strong>Funcionário</strong>: consulta tudo, cadastra e edita produtos e registra entradas, saídas e transferências.
          </>,
          <>
            <strong>Administrador</strong>: além disso, desenha as plantas dos galpões, exclui produtos e gerencia os usuários.
          </>,
          <>Em vez de excluir uma pessoa, <strong>desative</strong> o acesso: o histórico com o nome dela é mantido.</>,
        ]}
      />

      <div className="card">
        {error && <div className="alert alert-error" style={{ margin: 16 }}>{error}</div>}
        {loading && !data && <div className="skeleton" style={{ height: 120, margin: 16 }} />}
        {data && data.length === 0 && <EmptyState icon={UsersIcon} title="Nenhum usuário" />}
        {data && data.length > 0 && (
          <div className="table-wrap">
            <table className="table table-responsive">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil</th>
                  <th>Situação</th>
                  <th>Último acesso</th>
                  <th className="actions">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((u) => (
                  <tr key={u.id} style={u.active ? undefined : { opacity: 0.6 }}>
                    <td className="primary">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={u.name} />
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <strong>{u.name}</strong>
                          {u.id === me?.id && <span className="muted" style={{ fontSize: 12 }}>Você</span>}
                        </div>
                      </div>
                    </td>
                    <td data-label="E-mail">{u.email}</td>
                    <td data-label="Perfil">
                      <span className={`badge ${u.role === 'admin' ? 'badge-info' : ''}`}>
                        {u.role === 'admin' && <ShieldCheck size={13} />} {ROLE_LABEL[u.role]}
                      </span>
                    </td>
                    <td data-label="Situação">
                      <span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>{u.active ? 'Ativo' : 'Desativado'}</span>
                    </td>
                    <td data-label="Último acesso" className="muted">
                      {u.last_login_at ? formatRelative(u.last_login_at) : 'Nunca entrou'}
                    </td>
                    <td className="actions">
                      {!readOnly && (
                        <button type="button" className="icon-btn" title="Editar" aria-label={`Editar ${u.name}`} onClick={() => setEditing(u)}>
                          <Pencil size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing ? `Editar ${editing.name}` : 'Novo usuário'}
        subtitle={editing ? editing.email : 'A pessoa entra com este e-mail e a senha definida aqui'}
        size="sm"
      >
        {editing !== undefined && (
          <UserForm
            key={editing?.id ?? 'novo'}
            user={editing}
            isSelf={editing?.id === me?.id}
            onCancel={() => setEditing(undefined)}
            onSaved={(saved, created) => {
              setEditing(undefined);
              reload();
              toast.success(created ? 'Usuário criado' : 'Usuário atualizado', saved.name);
            }}
          />
        )}
      </Modal>
    </>
  );
}

export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      style={{
        display: 'grid',
        placeItems: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        background: 'linear-gradient(140deg, var(--color-brand-500), var(--color-brand-700))',
        color: '#fff',
        fontSize: size * 0.38,
        fontWeight: 700,
      }}
    >
      {initials || '?'}
    </span>
  );
}

function UserForm({
  user,
  isSelf,
  onSaved,
  onCancel,
}: {
  user: User | null;
  isSelf: boolean;
  onSaved: (user: User, created: boolean) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'funcionario');
  const [active, setActive] = useState(user?.active ?? true);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) return setError('Informe o nome.');
    if (!user && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Informe um e-mail válido.');
    if ((!user || password) && password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.');
    setSaving(true);
    setError(null);
    try {
      const saved = user
        ? await userService.update(user.id, { name: name.trim(), role, active, ...(password ? { password } : {}) })
        : await userService.create({ name: name.trim(), email: email.trim(), role, password });
      onSaved(saved, !user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="form-grid">
      {error && <div className="alert alert-error span-2">{error}</div>}
      <div className="field span-2">
        <label className="label" htmlFor="u-name">
          Nome
        </label>
        <input id="u-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Ana Souza" />
      </div>
      {!user && (
        <div className="field span-2">
          <label className="label" htmlFor="u-email">
            E-mail
          </label>
          <input id="u-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ana@empresa.com" />
        </div>
      )}
      <div className="field span-2">
        <span className="label">Perfil</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }} role="radiogroup" aria-label="Perfil">
          {(['funcionario', 'admin'] as Role[]).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={role === value}
              disabled={isSelf && value === 'funcionario'}
              className={`btn ${role === value ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setRole(value)}
            >
              {value === 'admin' ? <ShieldCheck size={16} /> : <UserCog size={16} />} {ROLE_LABEL[value]}
            </button>
          ))}
        </div>
      </div>
      <div className="field span-2">
        <label className="label" htmlFor="u-password">
          {user ? (
            <>
              Nova senha <span className="optional">(deixe em branco para manter)</span>
            </>
          ) : (
            'Senha inicial'
          )}
        </label>
        <input
          id="u-password"
          className="input"
          type="text"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo de 6 caracteres"
        />
        <span className="hint">Passe a senha para a pessoa; ela entra com o e-mail e esta senha.</span>
      </div>
      {user && !isSelf && (
        <label className="span-2" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer' }}>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--color-brand-600)' }} />
          Acesso ativo (desmarque para bloquear a entrada)
        </label>
      )}
      <div className="form-actions span-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving && <span className="spinner" aria-hidden />}
          {user ? 'Salvar' : 'Criar usuário'}
        </button>
      </div>
    </form>
  );
}
