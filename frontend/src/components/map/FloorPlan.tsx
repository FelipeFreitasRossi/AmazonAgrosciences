import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertTriangle,
  DoorOpen,
  FireExtinguisher,
  Forklift,
  Layers,
  Maximize2,
  Package,
  Plus,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Annotation, AnnotationIcon, Container, WarehouseMap } from '@/types/inventory.ts';
import { daysUntil, formatLiters } from '@/utils/format.ts';
import styles from './FloorPlan.module.css';

/** Tamanho, em pixels, de uma posição da grade com zoom 100%. */
export const CELL = 40;

export interface PlanLayout {
  plan_width: number;
  plan_height: number;
  sectors: Record<string, { x: number; y: number }>;
  annotations: Annotation[];
}

/** Monta a planta a partir dos dados do galpão; setores ainda sem posição são encaixados automaticamente. */
export function buildLayout(map: WarehouseMap): PlanLayout {
  const sectors: PlanLayout['sectors'] = {};
  const placed = map.sectors.filter((s) => s.x !== null && s.y !== null);
  placed.forEach((s) => (sectors[s.id] = { x: s.x as number, y: s.y as number }));

  const maxWidth = Math.max(map.warehouse.plan_width, 24);
  let cursorX = 1;
  let cursorY = placed.length ? Math.max(...placed.map((s) => (s.y as number) + s.rows)) + 1.5 : 1.5;
  let rowHeight = 0;
  for (const s of map.sectors.filter((item) => item.x === null || item.y === null)) {
    if (cursorX > 1 && cursorX + s.cols > maxWidth - 1) {
      cursorX = 1;
      cursorY += rowHeight + 1.5;
      rowHeight = 0;
    }
    sectors[s.id] = { x: cursorX, y: cursorY };
    cursorX += s.cols + 1.5;
    rowHeight = Math.max(rowHeight, s.rows);
  }

  return {
    plan_width: map.warehouse.plan_width,
    plan_height: map.warehouse.plan_height,
    sectors,
    annotations: map.warehouse.annotations ?? [],
  };
}

const snap = (value: number) => Math.max(0, Math.round(value * 4) / 4);

/** Tamanho da fonte para o texto caber na etiqueta (respeita as quebras de linha digitadas). */
function labelFontSize(a: Annotation): number {
  const lines = (a.text || 'Texto').split('\n');
  const longest = Math.max(...lines.map((line) => line.length), 1);
  const byWidth = (a.w * CELL - 14) / (longest * 0.68);
  const byHeight = (a.h * CELL - 6) / (lines.length * 1.2);
  return Math.max(7, Math.min(15, byWidth, byHeight));
}

// ------------------------------------------------------------------ ímã do produto

interface TokenProps {
  color: string;
  fill: number;
  code: string;
  shape?: 'round' | 'square';
  size?: number;
}

/** Ímã do quadro: cor do produto, etiqueta com o código e anel externo mostrando o nível. */
export function Token({ color, fill, code, shape = 'round', size }: TokenProps) {
  return (
    <span
      className={`${styles.token} ${shape === 'square' ? styles.square : ''}`}
      style={{ '--product': color, '--fill': fill, ...(size ? { width: size, height: size } : {}) } as CSSProperties}
    >
      <span className={styles.face}>
        <span className={styles.sticker}>{code}</span>
      </span>
    </span>
  );
}

// ------------------------------------------------------------------ ícones da planta

export const ICON_OPTIONS: { value: AnnotationIcon; label: string }[] = [
  { value: 'box', label: 'Caixas' },
  { value: 'fire', label: 'Extintor' },
  { value: 'max3', label: 'Empilhamento máx. 3' },
  { value: 'door', label: 'Porta / saída' },
  { value: 'forklift', label: 'Empilhadeira' },
  { value: 'warning', label: 'Atenção' },
];

function IconGlyph({ icon, size }: { icon: AnnotationIcon; size: number }) {
  switch (icon) {
    case 'box':
      return <Package size={size} strokeWidth={1.6} className={styles.iconBox} aria-label="Caixas" />;
    case 'fire':
      return (
        <span className={styles.iconFire}>
          <FireExtinguisher size={size * 0.8} strokeWidth={2} aria-label="Extintor" />
        </span>
      );
    case 'max3':
      return (
        <span className={styles.iconMax}>
          <Layers size={size * 0.42} strokeWidth={2.2} aria-hidden />
          <b style={{ fontSize: Math.max(4.5, size * 0.24) }}>MAX 3</b>
        </span>
      );
    case 'door':
      return <DoorOpen size={size} strokeWidth={1.8} className={styles.iconGeneric} aria-label="Porta" />;
    case 'forklift':
      return <Forklift size={size} strokeWidth={1.8} className={styles.iconGeneric} aria-label="Empilhadeira" />;
    default:
      return <AlertTriangle size={size} strokeWidth={2} className={styles.iconWarning} aria-label="Atenção" />;
  }
}

// ------------------------------------------------------------------ planta

interface FloorPlanProps {
  map: WarehouseMap;
  layout: PlanLayout;
  highlighted: Set<string> | null;
  editing?: boolean;
  selectedItem?: string | null;
  onSelectItem?: (id: string | null) => void;
  onMoveSector?: (id: string, x: number, y: number) => void;
  onMoveAnnotation?: (id: string, x: number, y: number) => void;
  onSelectContainer: (container: Container) => void;
  onEmpty: (sectorId: string, row: number, col: number) => void;
}

const ZOOM_STEPS = [1, 1.35, 1.8, 2.4, 3.2];
const FRAME = 12;

export default function FloorPlan({
  map,
  layout,
  highlighted,
  editing = false,
  selectedItem = null,
  onSelectItem,
  onMoveSector,
  onMoveAnnotation,
  onSelectContainer,
  onEmpty,
}: FloorPlanProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [zoomIndex, setZoomIndex] = useState(() => (window.innerWidth < 720 ? 3 : 0));
  const scale = fit * ZOOM_STEPS[zoomIndex];

  // Tamanho do quadro: o maior entre o definido e o necessário para caber tudo
  const { width, height } = useMemo(() => {
    let w = layout.plan_width;
    let h = layout.plan_height;
    for (const s of map.sectors) {
      const pos = layout.sectors[s.id];
      if (!pos) continue;
      w = Math.max(w, pos.x + s.cols + 1);
      h = Math.max(h, pos.y + s.rows + 1);
    }
    for (const a of layout.annotations) {
      w = Math.max(w, a.x + a.w + 0.5);
      h = Math.max(h, a.y + a.h + 0.5);
    }
    return { width: Math.ceil(w), height: Math.ceil(h) };
  }, [layout, map.sectors]);

  const boardWidth = width * CELL + FRAME * 2;
  const boardHeight = height * CELL + FRAME * 2;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const byWidth = (el.clientWidth - 2) / boardWidth;
      // No computador a planta inteira cabe no espaço que sobra abaixo do painel; no celular ocupa a largura
      const top = el.getBoundingClientRect().top + window.scrollY;
      const available = Math.max(380, window.innerHeight - top - 20);
      const byHeight = window.innerWidth >= 720 ? available / boardHeight : Infinity;
      setFit(Math.max(0.2, Math.min(1.25, byWidth, byHeight)));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [boardWidth, boardHeight]);

  const byPosition = useMemo(() => {
    const result = new Map<string, Container>();
    map.sectors.forEach((s) => s.containers.forEach((c) => result.set(`${s.id}:${c.row}-${c.col}`, c)));
    return result;
  }, [map.sectors]);

  /** Arrastar com o mouse (fora do modo edição) move a vista do quadro. */
  function startPan(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (editing) {
      if (!target.closest('[data-plan-item]')) onSelectItem?.(null);
      return;
    }
    if (event.pointerType !== 'mouse' || event.button !== 0 || target.closest('button')) return;
    const el = viewportRef.current;
    if (!el) return;
    const start = { x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop };
    el.classList.add(styles.panning);
    const move = (ev: PointerEvent) => {
      el.scrollLeft = start.left - (ev.clientX - start.x);
      el.scrollTop = start.top - (ev.clientY - start.y);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.classList.remove(styles.panning);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  /** No modo edição, arrasta setores e elementos (encaixe a cada 1/4 de posição). */
  function startDrag(
    event: ReactPointerEvent<HTMLElement>,
    id: string,
    kind: 'sector' | 'annotation',
    origin: { x: number; y: number },
  ) {
    if (!editing) return;
    event.preventDefault();
    event.stopPropagation();
    onSelectItem?.(id);
    const startX = event.clientX;
    const startY = event.clientY;
    const unit = CELL * scale;
    const move = (ev: PointerEvent) => {
      const x = snap(origin.x + (ev.clientX - startX) / unit);
      const y = snap(origin.y + (ev.clientY - startY) / unit);
      if (kind === 'sector') onMoveSector?.(id, x, y);
      else onMoveAnnotation?.(id, x, y);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  const below = layout.annotations.filter((a) => a.type === 'aisle' || a.type === 'area');
  const above = layout.annotations.filter((a) => a.type === 'label' || a.type === 'icon');

  function renderAnnotation(a: Annotation) {
    const selected = editing && selectedItem === a.id;
    const horizontal = a.type === 'aisle' && a.w > a.h;
    const sizePx = Math.min(a.w, a.h) * CELL;
    return (
      <div
        key={a.id}
        data-plan-item
        className={[
          styles.annotation,
          styles[`ann_${a.type}`],
          horizontal ? styles.horizontal : '',
          editing ? styles.editable : '',
          selected ? styles.selected : '',
        ].join(' ')}
        style={{ left: a.x * CELL, top: a.y * CELL, width: a.w * CELL, height: a.h * CELL }}
        onPointerDown={editing ? (e) => startDrag(e, a.id, 'annotation', { x: a.x, y: a.y }) : undefined}
        title={editing ? 'Arraste para mover' : (a.text ?? undefined)}
      >
        {a.type === 'label' && <span className={styles.labelText} style={{ fontSize: labelFontSize(a) }}>{a.text || 'Texto'}</span>}
        {a.type === 'area' && a.text && <span className={styles.areaTitle}>{a.text}</span>}
        {a.type === 'icon' && <IconGlyph icon={a.icon ?? 'warning'} size={sizePx * 0.9} />}
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <span className={styles.toolbarHint}>
          {editing ? 'Arraste os blocos e elementos para posicioná-los.' : 'Arraste o quadro para mover a vista · use + para ampliar'}
        </span>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.control}
          onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
          disabled={zoomIndex === 0}
          aria-label="Diminuir zoom"
          title="Diminuir"
        >
          <ZoomOut size={17} />
        </button>
        <span className={styles.zoomValue}>{Math.round(ZOOM_STEPS[zoomIndex] * 100)}%</span>
        <button
          type="button"
          className={styles.control}
          onClick={() => setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
          disabled={zoomIndex === ZOOM_STEPS.length - 1}
          aria-label="Aumentar zoom"
          title="Ampliar"
        >
          <ZoomIn size={17} />
        </button>
        <button type="button" className={styles.control} onClick={() => setZoomIndex(0)} aria-label="Ver a planta inteira" title="Ver inteira">
          <Maximize2 size={16} />
        </button>
      </div>
      </div>

      <div
        ref={viewportRef}
        className={`${styles.viewport} ${editing ? styles.viewportEditing : ''}`}
        onPointerDown={startPan}
      >
        <div className={styles.sizer} style={{ width: boardWidth * scale, height: boardHeight * scale }}>
          <div
            className={`${styles.board} ${editing ? styles.boardEditing : ''}`}
            style={{ width: width * CELL, height: height * CELL, transform: `scale(${scale})`, borderWidth: FRAME }}
          >
            {below.map(renderAnnotation)}

            {map.sectors.map((sector) => {
              const pos = layout.sectors[sector.id];
              if (!pos) return null;
              const selected = editing && selectedItem === sector.id;
              return (
                <div
                  key={sector.id}
                  data-plan-item
                  className={`${styles.sector} ${editing ? styles.editable : ''} ${selected ? styles.selected : ''}`}
                  style={{ left: pos.x * CELL, top: pos.y * CELL, width: sector.cols * CELL, height: sector.rows * CELL }}
                  onPointerDown={editing ? (e) => startDrag(e, sector.id, 'sector', pos) : undefined}
                >
                  <span className={styles.sectorTag} title={sector.name ?? undefined}>
                    {sector.code}
                  </span>
                  <div
                    className={styles.grid}
                    style={{
                      gridTemplateColumns: `repeat(${sector.cols}, 1fr)`,
                      gridTemplateRows: `repeat(${sector.rows}, 1fr)`,
                    }}
                  >
                    {Array.from({ length: sector.rows * sector.cols }, (_, index) => {
                      const row = Math.floor(index / sector.cols) + 1;
                      const col = (index % sector.cols) + 1;
                      const number = String(index + 1).padStart(2, '0');
                      const code = `${map.warehouse.code}-${sector.code}-${number}`;
                      const container = byPosition.get(`${sector.id}:${row}-${col}`);

                      if (editing) {
                        return (
                          <span key={index} className={styles.cell}>
                            {container && (
                              <Token
                                color={container.product_color}
                                fill={container.fill_pct}
                                code={container.product_code}
                                shape={container.type_code === 'IBC' ? 'square' : 'round'}
                              />
                            )}
                          </span>
                        );
                      }

                      if (!container) {
                        return (
                          <button
                            key={index}
                            type="button"
                            className={`${styles.cell} ${styles.empty}`}
                            onClick={() => onEmpty(sector.id, row, col)}
                            title={`${code} · livre (clique para armazenar)`}
                            aria-label={`Posição ${code} livre`}
                          >
                            <Plus size={16} className={styles.plus} aria-hidden />
                          </button>
                        );
                      }

                      const days = daysUntil(container.expiry_date);
                      const isMatch = highlighted?.has(container.id);
                      return (
                        <button
                          key={index}
                          id={`slot-${container.id}`}
                          type="button"
                          className={`${styles.cell} ${highlighted ? (isMatch ? styles.match : styles.dim) : ''}`}
                          onClick={() => onSelectContainer(container)}
                          title={`${code} · ${container.product_name} · ${container.type_name} · ${formatLiters(container.volume_l)} de ${formatLiters(container.capacity_l)}`}
                          aria-label={`${code}: ${container.product_name}, ${formatLiters(container.volume_l)}`}
                        >
                          <Token
                            color={container.product_color}
                            fill={container.fill_pct}
                            code={container.product_code}
                            shape={container.type_code === 'IBC' ? 'square' : 'round'}
                          />
                          {days !== null && days <= 60 && (
                            <span className={`${styles.flag} ${days < 0 ? styles.flagDanger : ''}`} aria-hidden />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {above.map(renderAnnotation)}
          </div>
        </div>
      </div>
    </div>
  );
}
