import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, FileSpreadsheet, Leaf, Lock, Mail, Map as MapIcon, ShieldCheck, Sparkles } from 'lucide-react';
import { Token } from '@/components/map/FloorPlan.tsx';
import ThemeToggle from '@/components/layout/ThemeToggle.tsx';
import { useAuth } from '@/contexts/AuthContext.tsx';
import { ApiError } from '@/services/api.ts';
import { authService } from '@/services/authService.ts';
import type { AuthConfig } from '@/types/inventory.ts';
import styles from './LoginPage.module.css';

const FEATURES = [
  { icon: MapIcon, text: 'Mapa dos galpões igual ao quadro da fábrica' },
  { icon: ShieldCheck, text: 'Entradas, saídas e transferências com responsável' },
  { icon: FileSpreadsheet, text: 'Relatórios de estoque em Excel' },
];

// Miniatura decorativa da planta (ímãs de exemplo)
const PREVIEW: (null | { color: string; code: string; fill: number; square?: boolean })[] = [
  { color: '#1a7f5a', code: 'FOL-001', fill: 85, square: true },
  null,
  { color: '#2563a8', code: 'NPK-010', fill: 60 },
  null,
  { color: '#c27c0e', code: 'BIO-001', fill: 40, square: true },
  null,
  null,
  { color: '#7c3aed', code: 'MIC-005', fill: 95 },
  { color: '#c2410c', code: 'ORG-002', fill: 25, square: true },
  null,
];

export default function LoginPage() {
  const { login, notice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const slowTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    authService.config().then(setConfig).catch(() => setConfig(null));
    return () => window.clearTimeout(slowTimer.current);
  }, []);

  async function enter(emailValue: string, passwordValue: string) {
    if (!emailValue.trim() || !passwordValue) {
      setError('Informe o e-mail e a senha.');
      return;
    }
    setLoading(true);
    setError(null);
    setSlow(false);
    // Hospedagem gratuita "dorme" sem uso: avisa se demorar
    slowTimer.current = window.setTimeout(() => setSlow(true), 4000);
    try {
      await login(emailValue.trim(), passwordValue);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar. Tente novamente.');
      setLoading(false);
    } finally {
      window.clearTimeout(slowTimer.current);
      setSlow(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void enter(email, password);
  }

  function enterDemo() {
    if (!config?.demo_email || !config.demo_password) return;
    setEmail(config.demo_email);
    setPassword(config.demo_password);
    void enter(config.demo_email, config.demo_password);
  }

  return (
    <div className={styles.page}>
      <aside className={styles.brand}>
        <div className={styles.brandTop}>
          <span className={styles.logo} aria-hidden>
            <Leaf size={24} strokeWidth={2.2} />
          </span>
          <div>
            <strong>Amazon Agrosciences</strong>
            <span>Gestão de Estoque</span>
          </div>
        </div>

        <div className={styles.brandBody}>
          <h1>
            Cada IBC e barril
            <br />
            no lugar certo.
          </h1>
          <p>Saiba em segundos onde está cada fertilizante, quanto há em estoque e quem movimentou.</p>

          <div className={styles.board} aria-hidden>
            <div className={styles.boardGrid}>
              {PREVIEW.map((item, index) => (
                <span key={index} className={styles.boardCell}>
                  {item && <Token color={item.color} code={item.code} fill={item.fill} shape={item.square ? 'square' : 'round'} />}
                </span>
              ))}
            </div>
            <span className={styles.boardAisle} />
            <span className={styles.boardLabel}>Galpão 01</span>
          </div>

          <ul className={styles.features}>
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text}>
                <span>
                  <Icon size={16} aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <span className={styles.brandFoot}>© {new Date().getFullYear()} Amazon Agrosciences</span>
      </aside>

      <main className={styles.formSide}>
        <div className={styles.themeCorner}>
          <ThemeToggle variant="cycle" />
        </div>

        <form className={styles.card} onSubmit={submit} noValidate>
          <div className={styles.cardHead}>
            <h2>Entrar</h2>
            <p>Use o e-mail e a senha cadastrados pelo administrador.</p>
          </div>

          {notice && !error && <div className="alert alert-info">{notice}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          <div className="field">
            <label className="label" htmlFor="login-email">
              E-mail
            </label>
            <div className="input-group">
              <Mail size={17} aria-hidden />
              <input
                id="login-email"
                className="input"
                type="email"
                autoComplete="username"
                inputMode="email"
                placeholder="seu.nome@empresa.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="login-password">
              Senha
            </label>
            <div className="input-group">
              <Lock size={17} aria-hidden />
              <input
                id="login-password"
                className="input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Sua senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: 44 }}
              />
              <button
                type="button"
                className={`icon-btn ${styles.eye}`}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button type="submit" className={`btn btn-primary ${styles.submit}`} disabled={loading}>
            {loading ? <span className="spinner" aria-hidden /> : null}
            {loading ? 'Entrando...' : 'Entrar'}
            {!loading && <ArrowRight size={17} />}
          </button>

          {slow && (
            <p className={styles.slow}>
              O servidor está acordando (hospedagem gratuita). Na primeira vez do dia isso pode levar até 1 minuto.
            </p>
          )}

          {config?.demo_enabled && (
            <>
              <div className={styles.divider}>
                <span>ou</span>
              </div>
              <button type="button" className={`btn btn-secondary ${styles.submit}`} onClick={enterDemo} disabled={loading}>
                <Sparkles size={16} /> Entrar como demonstração
              </button>
            </>
          )}
        </form>
      </main>
    </div>
  );
}
