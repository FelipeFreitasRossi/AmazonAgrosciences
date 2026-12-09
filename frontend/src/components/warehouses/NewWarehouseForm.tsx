import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Copy, Factory, SquareDashed } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ApiError } from '@/services/api.ts';
import { warehouseService } from '@/services/inventoryService.ts';
import type { PlanTemplate, Warehouse } from '@/types/inventory.ts';
import styles from './NewWarehouseForm.module.css';

interface NewWarehouseFormProps {
  warehouses: Warehouse[];
  onCreated: (warehouse: Warehouse, template: PlanTemplate) => void;
  onCancel: () => void;
}

const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;

const TEMPLATES: { value: PlanTemplate; title: string; description: string; icon: LucideIcon }[] = [
  {
    value: 'blank',
    title: 'Quadro em branco',
    description: 'Comece do zero e desenhe os blocos, etiquetas e corredores do novo galpão.',
    icon: SquareDashed,
  },
  {
    value: 'copy',
    title: 'Copiar de outro galpão',
    description: 'Mesmos blocos e desenho de um galpão existente. Os recipientes não são copiados.',
    icon: Copy,
  },
  {
    value: 'factory',
    title: 'Modelo do quadro da fábrica',
    description: 'A planta do quadro real (6 blocos, caixas, corredor e envase), vazia.',
    icon: Factory,
  },
];

/** Próximo código livre no padrão G01, G02, G03... */
function nextCode(warehouses: Warehouse[]): string {
  const numbers = warehouses.map((w) => /^G(\d+)$/i.exec(w.code)?.[1]).filter(Boolean).map(Number);
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1;
  return `G${String(next).padStart(2, '0')}`;
}

/** Cadastro de um novo galpão com a escolha de como começar a planta (o mapa). */
export default function NewWarehouseForm({ warehouses, onCreated, onCancel }: NewWarehouseFormProps) {
  const suggested = useMemo(() => nextCode(warehouses), [warehouses]);
  const [code, setCode] = useState(suggested);
  const [name, setName] = useState(`Galpão ${suggested.slice(1)}`);
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<PlanTemplate>('blank');
  const [copyFrom, setCopyFrom] = useState(warehouses[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const source = warehouses.find((w) => w.id === copyFrom);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!CODE_PATTERN.test(code.trim())) return setError('Código inválido. Use letras e números, ex.: G02.');
    if (name.trim().length < 2) return setError('Informe o nome do galpão.');
    if (template === 'copy' && !copyFrom) return setError('Escolha o galpão de onde copiar a planta.');
    setSaving(true);
    setError(null);
    try {
      const created = await warehouseService.create({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || null,
        template,
        copy_from_id: template === 'copy' ? copyFrom : null,
      });
      onCreated(created, template);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar o galpão.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="form-grid">
      {error && <div className="alert alert-error span-2">{error}</div>}

      <div className="step-title">
        <span className="step-number">1</span>
        <div>
          <strong>Identificação</strong>
          <small>Como o galpão aparece nos botões do mapa e nos códigos de posição (ex.: G02-A-07).</small>
        </div>
      </div>

      <div className="field">
        <label className="label" htmlFor="nw-code">
          Código
        </label>
        <input id="nw-code" className="input mono" value={code} maxLength={30} onChange={(e) => setCode(e.target.value)} />
      </div>
      <div className="field">
        <label className="label" htmlFor="nw-name">
          Nome
        </label>
        <input id="nw-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field span-2">
        <label className="label" htmlFor="nw-desc">
          Descrição <span className="optional">(opcional)</span>
        </label>
        <input
          id="nw-desc"
          className="input"
          placeholder="Ex.: Galpão ao lado da doca 2"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="step-title">
        <span className="step-number">2</span>
        <div>
          <strong>Como começar o mapa</strong>
          <small>Depois você pode ajustar tudo em “Editar planta”.</small>
        </div>
      </div>

      <div className={`span-2 ${styles.templates}`} role="radiogroup" aria-label="Modelo da planta">
        {TEMPLATES.map(({ value, title, description: text, icon: Icon }) => {
          const disabled = value === 'copy' && warehouses.length === 0;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={template === value}
              disabled={disabled}
              className={`${styles.template} ${template === value ? styles.selected : ''}`}
              onClick={() => setTemplate(value)}
            >
              <span className={styles.preview} aria-hidden>
                <TemplatePreview kind={value} />
              </span>
              <span className={styles.templateText}>
                <strong>
                  <Icon size={15} aria-hidden /> {title}
                </strong>
                <span>{disabled ? 'Ainda não há galpões para copiar.' : text}</span>
              </span>
            </button>
          );
        })}
      </div>

      {template === 'copy' && (
        <div className="field span-2">
          <label className="label" htmlFor="nw-source">
            Copiar a planta de
          </label>
          <select id="nw-source" className="select" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name} ({w.sectors.length} blocos, {w.positions_total} posições)
              </option>
            ))}
          </select>
          {source && (
            <span className="hint">
              Serão copiados {source.sectors.length} bloco(s) com as mesmas posições, etiquetas e corredores. O novo galpão começa vazio.
            </span>
          )}
        </div>
      )}

      <div className="form-actions span-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving && <span className="spinner" aria-hidden />}
          {template === 'blank' ? 'Criar e desenhar a planta' : 'Criar galpão'}
        </button>
      </div>
    </form>
  );
}

/** Miniatura ilustrativa de cada modelo. */
function TemplatePreview({ kind }: { kind: PlanTemplate }) {
  const blocks =
    kind === 'blank'
      ? []
      : kind === 'factory'
        ? [
            [18, 6, 30, 16],
            [4, 30, 12, 30],
            [18, 62, 26, 22],
            [56, 6, 20, 16],
            [84, 6, 10, 16],
            [60, 50, 34, 30],
          ]
        : [
            [8, 8, 36, 22],
            [56, 8, 36, 22],
            [8, 46, 84, 30],
          ];
  return (
    <svg viewBox="0 0 100 90" width="100%" height="100%">
      <rect x="1" y="1" width="98" height="88" rx="4" className={styles.svgBoard} />
      {blocks.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} className={styles.svgBlock} />
      ))}
      {kind === 'factory' && <rect x="50" y="28" width="4" height="34" className={styles.svgAisle} />}
      {kind === 'blank' && (
        <path d="M50 35v20M40 45h20" className={styles.svgPlus} strokeLinecap="round" />
      )}
    </svg>
  );
}
