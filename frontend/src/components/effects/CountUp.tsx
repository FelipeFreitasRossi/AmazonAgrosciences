import { useEffect, useRef, useState } from 'react';

interface CountUpProps {
  value: number;
  format: (value: number) => string;
  /** Duração da animação em milissegundos. */
  duration?: number;
}

/** Número que "conta" de 0 até o valor quando aparece na tela. */
export default function CountUp({ value, format, duration = 900 }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(value);
  const started = useRef(false);
  const previous = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const animate = () => {
      const from = previous.current;
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplay(from + (value - from) * eased);
        if (t < 1) frame = requestAnimationFrame(step);
        else previous.current = value;
      };
      frame = requestAnimationFrame(step);
    };

    if (started.current) {
      animate();
      return () => cancelAnimationFrame(frame);
    }

    setDisplay(0);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          started.current = true;
          observer.disconnect();
          animate();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  // Inteiros continuam inteiros durante a contagem
  const shown = Number.isInteger(value) ? Math.round(display) : display;
  return (
    <span ref={ref} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {format(shown)}
    </span>
  );
}
