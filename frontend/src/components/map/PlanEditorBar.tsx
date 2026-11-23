import { useEffect, useState } from 'react';
import { AlertTriangle, Minus, Save, Square, Trash2, Type, X } from 'lucide-react';
import type { Annotation, AnnotationIcon, AnnotationType, SectorMap } from '@/types/inventory.ts';
import { ICON_OPTIONS } from './FloorPlan.tsx';
import type { PlanLayout } from './FloorPlan.tsx';
import styles from './PlanEditorBar.module.css';

interface PlanEditorBarProps {
  draft: PlanLayout;
  sectors: SectorMap[];
  selectedId: string | null;
  saving: boolean;
  onChange: (draft: PlanLayout) => void;
  onSelect: (id: string | null) => void;
  onSave: () => void;
  onCancel: () => void;
}

/** Campo numérico que só aplica o valor ao sair do campo ou apertar Enter (permite digitar livremente). */
function NumberField({
  value,
  min,
  max,
  label,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  label: string;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(String(value).replace('.', ','));
  useEffect(() => setText(String(value).replace('.', ',')), [value]);

  function commit() {
    const parsed = Number(text.replace(',', '.'));
    if (!Number.isFinite(parsed)) return setText(String(value).replace('.', ','));
    const clamped = Math.min(max, Math.max(min, Math.round(parsed * 4) / 4));
    onCommit(clamped);
    setText(String(clamped).replace('.', ','));
  }

  return (
    <input
      className="input"
      inputMode="decimal"
      value={text}
      aria-label={label}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
      }}
    />
  );
}

function newId(): string {
  return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULTS: Record<AnnotationType, Partial<Annotation>> = {
  label: { w: 5, h: 1.1, text: 'Novo texto' },
  aisle: { w: 1, h: 8 },
  area: { w: 6, h: 4, text: 'Área' },
  icon: { w: 1.2, h: 1.2, icon: 'fire' },
};

const TYPE_LABEL: Record<AnnotationType, string> = {
  label: 'Etiqueta de texto',
  aisle: 'Corredor',
  area: 'Área marcada',
  icon: 'Ícone',
};

/** Barra do modo "Editar planta": adicionar elementos, ajustar o selecionado e salvar. */
export default function PlanEditorBar({
  draft,
  sectors,
  selectedId,
  saving,
  onChange,
  onSelect,
  onSave,
  onCancel,
}: PlanEditorBarProps) {
  const annotation = draft.annotations.find((a) => a.id === selectedId) ?? null;
  const sector = sectors.find((s) => s.id === selectedId) ?? null;

  function add(type: AnnotationType) {
    const base = DEFAULTS[type];
    const item: Annotation = {
      id: newId(),
      type,
      x: Math.max(0, Math.round(draft.plan_width / 2 - (base.w ?? 2) / 2)),
      y: 1,
      w: base.w ?? 2,
      h: base.h ?? 1,
      text: base.text ?? null,
      icon: (base.icon as AnnotationIcon | undefined) ?? null,
    };
    onChange({ ...draft, annotations: [...draft.annotations, item] });
    onSelect(item.id);
  }

  function update(changes: Partial<Annotation>) {
    if (!annotation) return;
    onChange({
      ...draft,
      annotations: draft.annotations.map((a) => (a.id === annotation.id ? { ...a, ...changes } : a)),
    });
  }

  function remove() {
    if (!annotation) return;
    onChange({ ...draft, annotations: draft.annotations.filter((a) => a.id !== annotation.id) });
    onSelect(null);
  }

  return (
    <div className={`card ${styles.bar}`}>
      <div className={styles.top}>
        <div className={styles.intro}>
          <strong>Editando a planta</strong>
          <span>Arraste os blocos e os elementos para deixar igual ao galpão. Toque num item para ajustá-lo.</span>
        </div>
        <div className={styles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
            <X size={16} /> Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={onSave} disabled={saving}>
            {saving ? <span className="spinner" aria-hidden /> : <Save size={16} />}
            Salvar planta
          </button>
        </div>
      </div>

      <div className={styles.row}>
        <span className={styles.rowTitle}>Adicionar</span>
        <div className={styles.addButtons}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => add('label')}>
            <Type size={15} /> Texto
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => add('aisle')}>
            <Minus size={15} style={{ transform: 'rotate(90deg)' }} /> Corredor
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => add('area')}>
            <Square size={15} /> Área
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => add('icon')}>
            <AlertTriangle size={15} /> Ícone
          </button>
        </div>
        <div className={styles.boardSize}>
          <label>
            Quadro
            <NumberField
              value={draft.plan_width}
              min={10}
              max={200}
              label="Largura do quadro em posições"
              onCommit={(v) => onChange({ ...draft, plan_width: Math.round(v) })}
            />
            ×
            <NumberField
              value={draft.plan_height}
              min={8}
              max={200}
              label="Altura do quadro em posições"
              onCommit={(v) => onChange({ ...draft, plan_height: Math.round(v) })}
            />
          </label>
        </div>
      </div>

      {sector && (
        <div className={styles.selected}>
          <span className="badge badge-info">Setor {sector.code}</span>
          <span className="muted">
            {sector.rows} linhas × {sector.cols} colunas{sector.name ? ` · ${sector.name}` : ''}. Arraste para posicionar. Para mudar o
            tamanho, use a tela Galpões.
          </span>
        </div>
      )}

      {annotation && (
        <div className={styles.selected}>
          <span className="badge badge-info">{TYPE_LABEL[annotation.type]}</span>

          {(annotation.type === 'label' || annotation.type === 'area') && (
            <textarea
              className={`textarea ${styles.textInput}`}
              value={annotation.text ?? ''}
              maxLength={120}
              rows={2}
              placeholder="Texto (Enter quebra a linha)"
              onChange={(e) => update({ text: e.target.value })}
              aria-label="Texto"
            />
          )}

          {annotation.type === 'icon' && (
            <select
              className={`select ${styles.textInput}`}
              value={annotation.icon ?? 'warning'}
              onChange={(e) => update({ icon: e.target.value as AnnotationIcon })}
              aria-label="Ícone"
            >
              {ICON_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}

          <label className={styles.size}>
            Larg.
            <NumberField key={`w-${annotation.id}`} value={annotation.w} min={0.25} max={200} label="Largura" onCommit={(w) => update({ w })} />
          </label>
          <label className={styles.size}>
            Alt.
            <NumberField key={`h-${annotation.id}`} value={annotation.h} min={0.25} max={200} label="Altura" onCommit={(h) => update({ h })} />
          </label>

          <button type="button" className="btn btn-ghost btn-sm" onClick={remove} style={{ color: 'var(--color-danger-600)' }}>
            <Trash2 size={15} /> Excluir
          </button>
        </div>
      )}

      {!sector && !annotation && (
        <p className={styles.tip}>
          Medidas em posições: 1 = tamanho de um quadrado da grade. Corredores mais largos que altos ficam na horizontal.
        </p>
      )}
    </div>
  );
}
