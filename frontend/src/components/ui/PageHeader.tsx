import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: string;
  /** Pequeno texto acima do título, ex.: a seção do menu. */
  eyebrow?: string;
  icon?: LucideIcon;
  description?: ReactNode;
  actions?: ReactNode;
}

/**
 * Cabeçalho da página. Ao rolar, fica preso no topo em versão compacta
 * (título menor, sem descrição), mantendo os botões de ação sempre à mão.
 */
export default function PageHeader({ title, eyebrow, icon: Icon, description, actions }: PageHeaderProps) {
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    // Margem entre prender e soltar evita "piscar" no limite
    const onScroll = () => setStuck((was) => (was ? window.scrollY > 4 : window.scrollY > 24));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className={`${styles.header} ${stuck ? styles.stuck : ''}`}>
      <div className={styles.inner}>
        <div className={styles.lead}>
          {Icon && (
            <span className={styles.icon} aria-hidden>
              <Icon size={22} />
            </span>
          )}
          <div className={styles.text}>
            {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
            <h1>{title}</h1>
            {description && <p className={styles.description}>{description}</p>}
          </div>
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}
