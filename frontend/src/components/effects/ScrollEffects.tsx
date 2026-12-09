import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ArrowUp } from 'lucide-react';
import styles from './ScrollEffects.module.css';

/** Elementos que aparecem com animação ao entrar na tela, em todas as páginas. */
const REVEAL_SELECTOR = '.card, [data-reveal-item], .table tbody tr';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Revela cartões, painéis e linhas de tabela conforme entram na tela (com escalonamento),
 * inclusive os que surgem depois (ex.: dados carregados ou filtros aplicados).
 */
export function useScrollReveal(containerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container || prefersReducedMotion() || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left,
          );
        visible.forEach((entry, index) => {
          const el = entry.target as HTMLElement;
          el.style.setProperty('--reveal-delay', `${Math.min(index, 10) * 60}ms`);
          el.dataset.reveal = 'in';
          observer.unobserve(el);
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -32px 0px' },
    );

    const seen = new WeakSet<Element>();
    const scan = () => {
      container.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        el.dataset.reveal = 'init';
        observer.observe(el);
      });
    };

    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(container, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [containerRef]);
}

/** Barra de progresso da rolagem (topo) e botão "voltar ao topo". */
export default function ScrollIndicators() {
  const barRef = useRef<HTMLDivElement>(null);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`;
        barRef.current.style.opacity = max > 80 ? '1' : '0';
      }
      setShowTop(window.scrollY > 480);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <div ref={barRef} className={styles.progress} aria-hidden />
      <button
        type="button"
        className={`${styles.toTop} ${showTop ? styles.toTopVisible : ''}`}
        onClick={() => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })}
        aria-label="Voltar ao topo"
        title="Voltar ao topo"
        tabIndex={showTop ? 0 : -1}
      >
        <ArrowUp size={20} />
      </button>
    </>
  );
}
