import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Grid3x3, Minus, Save, Square, Trash2, Type, X } from 'lucide-react';
import { ApiError } from '@/services/api.ts';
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
  /** Blocos (setores) são gravados na hora; a posição entra no desenho ao salvar a planta. */
  onAddSector: (data: { code: string; name: string | null; rows: number; cols: number }) => Promise<void>;
  onUpdateSector: (id: string, data: { name: string | null; rows: number; cols: number }) => Promise<void>;
  onDeleteSector: (id: string) => Promise<void>;
}

/** Próxima letra livre para um novo bloco (A, B, C...). */
function nextSectorCode(sectors: SectorMap[]): string {
  const used = new Set(sectors.map((s) => s.code.toUpperCase()));
  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    if (!used.has(letter)) return letter;
  }
  return `S${sectors.length + 1}`;
}

/** Formulário compacto de bloco: código (só ao criar), nome, linhas e colunas. */
function SectorFields({
  initial,
  withCode,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: { code: string; name: string; rows: number; cols: number };
  withCode: boolean;
  submitLabel: string;
  onSubmit: (data: { code: string; name: string | null; rows: number; cols: number }) => Promise<void>;
  onCancel?: () => void;
}) {
  const [code, setCode] = useState(initial.code);
  const [name, setName] = useState(initial.name);
  const [rows, setRows] = useState(String(initial.rows));
  const [cols, setCols] = useState(String(initial.cols));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCode(initial.code);
    setName(initial.name);
    setRows(String(initial.rows));
    setCols(String(initial.cols));
    setError(null);
  }, [initial.code, initial.name, initial.rows, initial.cols]);

  async function submit() {
    const r = Number(rows);
    const c = Number(cols);
    if (withCode && !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(code.trim())) return setError('Código inválido (ex.: G, H, B2).');
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 1 || r > 26 || c < 1 || c > 40) {
      return setError('Linhas de 1 a 26 e colunas de 1 a 40.');
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ code: code.trim().toUpperCase(), name: name.trim() || null, rows: r, cols: c });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar o bloco.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.sectorForm}>
      {withCode && (
        <label className={styles.size}>
          Código
          <input className={`input mono ${styles.short}`} value={code} maxLength={30} onChange={(e) => setCode(e.target.value)} />
        </label>
      )}
      <label className={styles.size}>
        Nome
        <input className={`input ${styles.nameInput}`} value={name} placeholder="Ex.: Área de foliares" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className={styles.size}>
        Linhas
        <input className={`input ${styles.short}`} inputMode="numeric" value={rows} onChange={(e) => setRows(e.target.value)} />
      </label>
      <label className={styles.size}>
        Colunas
        <input className={`input ${styles.short}`} inputMode="numeric" value={cols} onChange={(e) => setCols(e.target.value)} />
      </label>
      <button type="button" className="btn btn-primary btn-sm" onClick={submit} disabled={busy}>
        {busy ? <span className="spinner" aria-hidden /> : <Check size={15} />} {submitLabel}
      </button>
      {onCancel && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      )}
      {error && <span className="field-error" style={{ flexBasis: '100%' }}>{error}</span>}
    </div>
  );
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
  onAddSector,
  onUpdateSector,
  onDeleteSector,
}: PlanEditorBarProps) {
  const annotation = draft.annotations.find((a) => a.id === selectedId) ?? null;
  const sector = sectors.find((s) => s.id === selectedId) ?? null;
  const [addingSector, setAddingSector] = useState(sectors.length === 0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDelete(false);
    setDeleteError(null);
  }, [selectedId]);

  async function removeSector() {
    if (!sector) return;
    try {
      await onDeleteSector(sector.id);
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Não foi possível excluir o bloco.');
      setConfirmDelete(false);
    }
  }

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
          <button
            type="button"
            className={`btn btn-sm ${addingSector ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setAddingSector((v) => !v);
              onSelect(null);
            }}
            title="Bloco de posições (grade de linhas × colunas) onde ficam os recipientes"
          >
            <Grid3x3 size={15} /> Bloco
          </button>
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

      {addingSector && !sector && !annotation && (
        <div className={styles.selected}>
          <span className="badge badge-success">Novo bloco</span>
          <SectorFields
            initial={{ code: nextSectorCode(sectors), name: '', rows: 3, cols: 5 }}
            withCode
            submitLabel="Adicionar bloco"
            onSubmit={async (data) => {
              await onAddSector(data);
              setAddingSector(false);
            }}
            onCancel={sectors.length ? () => setAddingSector(false) : undefined}
          />
          <span className={styles.tip} style={{ flexBasis: '100%' }}>
            {sectors.length === 0
              ? 'Este galpão ainda não tem blocos. Crie o primeiro: cada bloco é uma grade de posições onde ficam os IBCs e barris.'
              : 'O bloco aparece abaixo dos outros; depois arraste para a posição certa.'}
          </span>
        </div>
      )}

      {sector && (
        <div className={styles.selected}>
          <span className="badge badge-info">Bloco {sector.code}</span>
          <SectorFields
            initial={{ code: sector.code, name: sector.name ?? '', rows: sector.rows, cols: sector.cols }}
            withCode={false}
            submitLabel="Aplicar"
            onSubmit={(data) => onUpdateSector(sector.id, data)}
          />
          {confirmDelete ? (
            <span className={styles.confirm}>
              Excluir o bloco {sector.code}?
              <button type="button" className="btn btn-danger btn-sm" onClick={removeSector}>
                Sim, excluir
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
                Não
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmDelete(true)}
              style={{ color: 'var(--color-danger-600)' }}
            >
              <Trash2 size={15} /> Excluir bloco
            </button>
          )}
          <span className={styles.tip} style={{ flexBasis: '100%' }}>
            {deleteError ?? 'Arraste o bloco para posicioná-lo. Linhas, colunas e nome são gravados ao clicar em Aplicar.'}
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

      {!sector && !annotation && !addingSector && (
        <p className={styles.tip}>
          Medidas em posições: 1 = tamanho de um quadrado da grade. Corredores mais largos que altos ficam na horizontal.
        </p>
      )}
    </div>
  );
}
