import { useState } from 'react';
import { Check, MapPin, PackagePlus, Plus, Rocket, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import styles from './GettingStarted.module.css';

const KEY = 'amazon-agro:primeiros-passos-oculto';

interface Step {
  title: string;
  description: string;
  done: boolean;
  action: string;
  icon: LucideIcon;
  to: string;
}

interface GettingStartedProps {
  products: number;
  containers: number;
  hasOperations: boolean;
  onNavigate: (to: string) => void;
  /** Versão grande, usada quando o estoque ainda está vazio. */
  prominent?: boolean;
}

/** Guia "Primeiros passos" com o progresso real do uso do sistema. */
export default function GettingStarted({ products, containers, hasOperations, onNavigate, prominent }: GettingStartedProps) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'sim';
    } catch {
      return false;
    }
  });

  const steps: Step[] = [
    {
      title: 'Cadastre um fertilizante',
      description: 'Nome, código, categoria e características. Feito uma vez para cada produto.',
      done: products > 0,
      action: 'Cadastrar produto',
      icon: Plus,
      to: '/produtos?novo=1',
    },
    {
      title: 'Registre a primeira entrada',
      description: 'No mapa, toque numa posição livre e informe o recipiente (IBC ou barril) e os litros.',
      done: containers > 0,
      action: 'Nova entrada',
      icon: PackagePlus,
      to: '/mapa?novo=1',
    },
    {
      title: 'Localize e movimente',
      description: 'Busque no mapa onde está um produto e registre uma saída ou transferência.',
      done: hasOperations,
      action: 'Abrir o mapa',
      icon: MapPin,
      to: '/mapa',
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const allDone = completed === steps.length;
  const current = steps.findIndex((s) => !s.done);

  if (!prominent && (hidden || allDone)) return null;

  function hide() {
    setHidden(true);
    try {
      localStorage.setItem(KEY, 'sim');
    } catch {
      /* ignora */
    }
  }

  return (
    <section className={`card ${styles.guide} ${prominent ? styles.prominent : ''}`}>
      <header className={styles.header}>
        <span className={styles.badge} aria-hidden>
          <Rocket size={18} />
        </span>
        <div className={styles.headText}>
          <h2>{prominent ? 'Vamos começar: o galpão já está montado' : 'Primeiros passos'}</h2>
          <p>
            {prominent
              ? 'A planta do Galpão 01 está pronta e vazia. Siga os passos abaixo e o mapa vai sendo ocupado.'
              : 'Complete os passos para dominar o sistema.'}
          </p>
        </div>
        <div className={styles.meter}>
          <span>
            {completed} de {steps.length} concluídos
          </span>
          <div className="progress" style={{ width: 140 }}>
            <span style={{ width: `${(completed / steps.length) * 100}%` }} />
          </div>
        </div>
        {!prominent && (
          <button type="button" className="icon-btn" onClick={hide} aria-label="Ocultar primeiros passos" title="Ocultar">
            <X size={16} />
          </button>
        )}
      </header>

      <ol className={styles.steps}>
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isCurrent = index === current;
          return (
            <li key={step.title} className={`${styles.step} ${step.done ? styles.done : ''} ${isCurrent ? styles.current : ''}`}>
              <span className={styles.number} aria-hidden>
                {step.done ? <Check size={16} strokeWidth={3} /> : index + 1}
              </span>
              <div className={styles.stepText}>
                <strong>{step.title}</strong>
                <span>{step.description}</span>
              </div>
              {step.done ? (
                <span className="badge badge-success">Concluído</span>
              ) : (
                <button
                  type="button"
                  className={`btn btn-sm ${isCurrent ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => onNavigate(step.to)}
                >
                  <Icon size={15} /> {step.action}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
