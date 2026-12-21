import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BookOpen, Map as MapIcon, MapPin, PackagePlus, PencilRuler, Plus, Search, Warehouse as WarehouseIcon, X } from 'lucide-react';
import ContainerForm from '@/components/map/ContainerForm.tsx';
import ContainerPanel from '@/components/map/ContainerPanel.tsx';
import MapGuide from '@/components/map/MapGuide.tsx';
import FloorPlan, { buildLayout } from '@/components/map/FloorPlan.tsx';
import type { PlanLayout } from '@/components/map/FloorPlan.tsx';
import PlanEditorBar from '@/components/map/PlanEditorBar.tsx';
import type { LocationValue } from '@/components/map/LocationPicker.tsx';
import EmptyState from '@/components/ui/EmptyState.tsx';
import NewWarehouseForm from '@/components/warehouses/NewWarehouseForm.tsx';
import Modal from '@/components/ui/Modal.tsx';
import { useAuth } from '@/contexts/AuthContext.tsx';
import { useToast } from '@/contexts/ToastContext.tsx';
import { useFetch } from '@/hooks/useFetch.ts';
import { ApiError } from '@/services/api.ts';
import { containerService, productService, warehouseService } from '@/services/inventoryService.ts';
import type { Container, PlanTemplate, Product, Warehouse, WarehouseMap } from '@/types/inventory.ts';
import { formatLiters, formatPercent } from '@/utils/format.ts';
import styles from './MapPage.module.css';

interface EntryState {
  productId?: string;
  location?: LocationValue | null;
}

export default function MapPage() {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get('busca') ?? '');
  const [debounced, setDebounced] = useState(searchText);
  const [selected, setSelected] = useState<Container | null>(null);
  const [entry, setEntry] = useState<EntryState | null>(null);
  const [flash, setFlash] = useState<Set<string> | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PlanLayout | null>(null);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [savingLayout, setSavingLayout] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [newWarehouseOpen, setNewWarehouseOpen] = useState(false);
  const [editAfterLoad, setEditAfterLoad] = useState<string | null>(null);

  const warehouseParam = params.get('galpao') ?? '';

  const warehouses = useFetch((signal) => warehouseService.list(signal), []);
  const products = useFetch((signal) => productService.list({}, signal), []);
  const types = useFetch((signal) => containerService.types(signal), []);

  const warehouseId = warehouseParam || warehouses.data?.[0]?.id || '';

  const map = useFetch<WarehouseMap | null>(
    (signal) => (warehouseId ? warehouseService.map(warehouseId, signal) : Promise.resolve(null)),
    [warehouseId],
  );

  // Busca global (todos os galpões) com atraso para não consultar a cada tecla
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(searchText.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const results = useFetch<Container[] | null>(
    (signal) => (debounced ? containerService.list({ search: debounced }, signal) : Promise.resolve(null)),
    [debounced],
  );

  // Abre a entrada quando vem de outra tela (?novo=<produto>)
  useEffect(() => {
    const novo = params.get('novo');
    if (novo !== null) {
      setEntry({ productId: novo && novo !== '1' ? novo : undefined });
      const next = new URLSearchParams(params);
      next.delete('novo');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const highlighted = useMemo(() => {
    if (flash) return flash;
    if (!debounced || !results.data) return null;
    return new Set(results.data.map((c) => c.id));
  }, [debounced, results.data, flash]);

  // Rola até o primeiro recipiente destacado
  useEffect(() => {
    if (!highlighted || !map.data) return;
    const first = map.data.sectors.flatMap((s) => s.containers).find((c) => highlighted.has(c.id));
    if (first) document.getElementById(`slot-${first.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  }, [highlighted, map.data]);

  const resultsByWarehouse = useMemo(() => {
    const groups = new Map<string, { code: string; count: number }>();
    results.data?.forEach((c) => {
      if (!c.warehouse_id) return;
      const group = groups.get(c.warehouse_id) ?? { code: c.warehouse_code, count: 0 };
      group.count += 1;
      groups.set(c.warehouse_id, group);
    });
    return [...groups.entries()].sort((a, b) => a[1].code.localeCompare(b[1].code));
  }, [results.data]);

  const legend = useMemo(() => {
    const totals = new Map<string, { name: string; code: string; color: string; volume: number; count: number }>();
    map.data?.sectors.forEach((s) =>
      s.containers.forEach((c) => {
        const item = totals.get(c.product_id) ?? { name: c.product_name, code: c.product_code, color: c.product_color, volume: 0, count: 0 };
        item.volume += c.volume_l;
        item.count += 1;
        totals.set(c.product_id, item);
      }),
    );
    return [...totals.values()].sort((a, b) => b.volume - a.volume);
  }, [map.data]);

  function selectWarehouse(id: string) {
    const next = new URLSearchParams(params);
    next.set('galpao', id);
    setParams(next, { replace: true });
  }

  function refresh() {
    map.reload();
    warehouses.reload();
    products.reload();
  }

  function handleCreated(container: Container) {
    setEntry(null);
    toast.success(`${container.code} armazenado`, `${container.product_name} · ${container.location_label}`);
    if (container.warehouse_id && container.warehouse_id !== warehouseId) selectWarehouse(container.warehouse_id);
    setFlash(new Set([container.id]));
    window.setTimeout(() => setFlash(null), 4500);
    refresh();
  }

  function handleChanged(container: Container, message: string) {
    toast.success(message);
    setSelected(container.status === 'active' ? container : null);
    refresh();
  }

  function addProduct(product: Product) {
    products.setData((list) => (list ? [...list, product].sort((a, b) => a.name.localeCompare(b.name)) : [product]));
  }

  const layout = useMemo(() => (map.data ? buildLayout(map.data) : null), [map.data]);

  function startEditing() {
    if (!layout) return;
    setDraft(JSON.parse(JSON.stringify(layout)) as PlanLayout);
    setSelectedItem(null);
    setEditing(true);
  }

  // Galpão novo em branco: abre o editor assim que o mapa dele carregar
  useEffect(() => {
    if (editAfterLoad && map.data?.warehouse.id === editAfterLoad && layout && !editing) {
      setEditAfterLoad(null);
      startEditing();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editAfterLoad, map.data, layout, editing]);

  function handleWarehouseCreated(created: Warehouse, template: PlanTemplate) {
    setNewWarehouseOpen(false);
    warehouses.reload();
    selectWarehouse(created.id);
    if (template === 'blank') {
      setEditAfterLoad(created.id);
      toast.success(`${created.name} criado`, 'Agora desenhe a planta: comece adicionando os blocos.');
    } else {
      toast.success(`${created.name} criado`, template === 'copy' ? 'A planta foi copiada, vazia.' : 'Planta do quadro da fábrica, vazia.');
    }
  }

  /** Novo bloco: gravado na hora, posicionado abaixo dos existentes; a posição final vai com "Salvar planta". */
  async function addSector(data: { code: string; name: string | null; rows: number; cols: number }) {
    if (!draft || !map.data || !warehouseId) return;
    let bottom = 0;
    for (const s of map.data.sectors) {
      const pos = draft.sectors[s.id];
      if (pos) bottom = Math.max(bottom, pos.y + s.rows);
    }
    const x = 1;
    const y = bottom ? bottom + 1.5 : 1.5;
    const updated = await warehouseService.createSector(warehouseId, { ...data, x, y });
    const created = updated.sectors.find((s) => s.code === data.code);
    if (created) {
      setDraft((d) => (d ? { ...d, sectors: { ...d.sectors, [created.id]: { x, y } } } : d));
      setSelectedItem(created.id);
    }
    toast.success(`Bloco ${data.code} adicionado`, 'Arraste para a posição certa e clique em Salvar planta.');
    map.reload();
    warehouses.reload();
  }

  async function updateSector(id: string, data: { name: string | null; rows: number; cols: number }) {
    await warehouseService.updateSector(id, data);
    toast.success('Bloco atualizado');
    map.reload();
    warehouses.reload();
  }

  async function deleteSector(id: string) {
    await warehouseService.removeSector(id);
    setDraft((d) => {
      if (!d) return d;
      const sectors = { ...d.sectors };
      delete sectors[id];
      return { ...d, sectors };
    });
    setSelectedItem(null);
    toast.success('Bloco excluído');
    map.reload();
    warehouses.reload();
  }

  function stopEditing() {
    setEditing(false);
    setDraft(null);
    setSelectedItem(null);
  }

  async function saveLayout() {
    if (!draft || !warehouseId) return;
    setSavingLayout(true);
    try {
      await warehouseService.saveLayout(warehouseId, {
        plan_width: draft.plan_width,
        plan_height: draft.plan_height,
        sectors: Object.entries(draft.sectors).map(([id, pos]) => ({ id, x: pos.x, y: pos.y })),
        annotations: draft.annotations,
      });
      toast.success('Planta salva', 'O mapa agora segue o novo desenho.');
      stopEditing();
      map.reload();
    } catch (err) {
      toast.error('Não foi possível salvar a planta', err instanceof ApiError ? err.message : undefined);
    } finally {
      setSavingLayout(false);
    }
  }

  const warehouse = map.data?.warehouse;
  const noWarehouses = warehouses.data && warehouses.data.length === 0;

  const occupancy = warehouse && warehouse.positions_total ? (warehouse.positions_used / warehouse.positions_total) * 100 : 0;

  return (
    <div className={styles.page}>
      {noWarehouses ? (
        <div className="card">
          <EmptyState
            icon={WarehouseIcon}
            title="Nenhum galpão cadastrado"
            description={
              isAdmin
                ? 'Cadastre os galpões e seus setores (grade de posições) para começar a montar o mapa.'
                : 'Um administrador precisa cadastrar os galpões antes de o mapa aparecer.'
            }
            action={
              isAdmin && (
                <button type="button" className="btn btn-primary" onClick={() => setNewWarehouseOpen(true)}>
                  <Plus size={16} /> Cadastrar galpão
                </button>
              )
            }
          />
        </div>
      ) : editing && draft && map.data ? (
        <PlanEditorBar
          draft={draft}
          sectors={map.data.sectors}
          selectedId={selectedItem}
          saving={savingLayout}
          onChange={setDraft}
          onSelect={setSelectedItem}
          onSave={saveLayout}
          onCancel={stopEditing}
          onAddSector={addSector}
          onUpdateSector={updateSector}
          onDeleteSector={deleteSector}
        />
      ) : (
        <section className={`card ${styles.panel}`}>
          {/* Linha 1: título, resumo do galpão e ações */}
          <div className={styles.top}>
            <div className={styles.intro}>
              <h1 className={styles.title}>
                <MapIcon size={19} aria-hidden /> Mapa do estoque
              </h1>
              <span className={styles.subtitle}>
                {warehouse ? (
                  <>
                    <strong>{warehouse.name}</strong> · {warehouse.positions_used} de {warehouse.positions_total} posições ocupadas (
                    {formatPercent(occupancy)}) · {formatLiters(warehouse.total_volume_l)} armazenados
                  </>
                ) : (
                  'Carregando galpão...'
                )}
              </span>
            </div>
            <div className={styles.actions}>
              <button type="button" className="btn btn-ghost" onClick={() => setGuideOpen(true)} title="Como ler a planta">
                <BookOpen size={16} /> <span className={styles.hideSm}>Como ler</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={startEditing}
                  disabled={!layout}
                  title="Arrastar blocos, adicionar textos, corredores e ícones"
                >
                  <PencilRuler size={16} /> Editar planta
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={() => setEntry({})}>
                <PackagePlus size={16} /> Nova entrada
              </button>
            </div>
          </div>

          {/* Linha 2: galpões e busca */}
          <div className={styles.row}>
            <span className={styles.rowTitle}>Galpão</span>
            <div className={styles.chips} role="tablist" aria-label="Galpões">
              {warehouses.data?.map((w) => {
                const pct = w.positions_total ? (w.positions_used / w.positions_total) * 100 : 0;
                const active = w.id === warehouseId;
                const matches = resultsByWarehouse.find(([id]) => id === w.id)?.[1].count;
                return (
                  <button
                    key={w.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`${styles.chip} ${active ? styles.chipActive : ''}`}
                    onClick={() => selectWarehouse(w.id)}
                    title={`${w.name} · ${formatPercent(pct)} ocupado`}
                  >
                    <span className={styles.chipCode}>{w.code}</span>
                    <span className={styles.chipMeter} aria-hidden>
                      <span style={{ width: `${pct}%` }} />
                    </span>
                    {matches !== undefined && <span className={styles.chipCount}>{matches}</span>}
                  </button>
                );
              })}
              {isAdmin && (
                <button
                  type="button"
                  className={`${styles.chip} ${styles.chipNew}`}
                  onClick={() => setNewWarehouseOpen(true)}
                  title="Cadastrar o mapa de outro galpão"
                >
                  <span className={styles.chipNewText}>
                    <Plus size={15} /> Novo galpão
                  </span>
                </button>
              )}
            </div>
            <div className={`input-group ${styles.search}`}>
              <Search size={16} aria-hidden />
              <input
                className="input"
                type="search"
                placeholder="Onde está? Produto, código do IBC, lote ou posição (G01-A-07)"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                aria-label="Buscar no estoque"
              />
              {searchText && (
                <button type="button" className={`icon-btn ${styles.clear}`} onClick={() => setSearchText('')} aria-label="Limpar busca">
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Resultado da busca */}
          {debounced && results.data && (
            <div className={styles.result}>
              <MapPin size={15} aria-hidden />
              {results.data.length === 0 ? (
                <span>Nenhum recipiente encontrado para “{debounced}”.</span>
              ) : (
                <span>
                  <strong>{results.data.length}</strong> recipiente(s) com “{debounced}”
                  {resultsByWarehouse.length > 1 ? ' em vários galpões. O número em cada galpão mostra quantos há nele.' : '.'}
                </span>
              )}
            </div>
          )}

          {/* Linha 3: legenda de cores */}
          {legend.length > 0 && (
            <div className={`${styles.row} ${styles.legendRow}`}>
              <span className={styles.rowTitle}>Produtos</span>
              <div className={styles.legend} aria-label="Legenda de cores dos produtos">
                {legend.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    className={styles.legendItem}
                    onClick={() => setSearchText(item.code)}
                    title={`${item.name}: ${formatLiters(item.volume)} em ${item.count} recipiente(s). Clique para localizar.`}
                  >
                    <span className="color-dot" style={{ background: item.color }} />
                    <span className={styles.legendName}>{item.name}</span>
                    <span className={styles.legendValue}>{formatLiters(item.volume)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {map.error && <div className="alert alert-error">{map.error}</div>}
      {!noWarehouses && map.loading && !map.data && <div className="skeleton" style={{ height: 480 }} />}

      {map.data && map.data.sectors.length === 0 && !editing && (
        <div className="card">
          <EmptyState
            icon={PencilRuler}
            title={`O mapa do ${map.data.warehouse.name} ainda está em branco`}
            description={
              isAdmin
                ? 'Desenhe a planta: adicione os blocos de posições (linhas × colunas), etiquetas, corredores e ícones, do jeito que está no galpão.'
                : 'Um administrador precisa desenhar a planta deste galpão.'
            }
            action={
              isAdmin && (
                <button type="button" className="btn btn-primary" onClick={startEditing}>
                  <PencilRuler size={16} /> Desenhar a planta
                </button>
              )
            }
          />
        </div>
      )}

      {map.data && layout && (map.data.sectors.length > 0 || editing) && (
        <FloorPlan
          map={map.data}
          layout={editing && draft ? draft : layout}
          highlighted={editing ? null : highlighted}
          editing={editing}
          selectedItem={selectedItem}
          onSelectItem={setSelectedItem}
          onMoveSector={(id, x, y) => setDraft((d) => (d ? { ...d, sectors: { ...d.sectors, [id]: { x, y } } } : d))}
          onMoveAnnotation={(id, x, y) =>
            setDraft((d) => (d ? { ...d, annotations: d.annotations.map((a) => (a.id === id ? { ...a, x, y } : a)) } : d))
          }
          onSelectContainer={setSelected}
          onEmpty={(sectorId, row, col) => setEntry({ location: { sectorId, row, col } })}
        />
      )}

      <Modal
        open={newWarehouseOpen}
        onClose={() => setNewWarehouseOpen(false)}
        title="Novo galpão"
        subtitle="Cadastre o galpão e escolha como começar o mapa dele"
        size="md"
      >
        {newWarehouseOpen && (
          <NewWarehouseForm
            warehouses={warehouses.data ?? []}
            onCreated={handleWarehouseCreated}
            onCancel={() => setNewWarehouseOpen(false)}
          />
        )}
      </Modal>

      <Modal open={guideOpen} onClose={() => setGuideOpen(false)} title="Como ler a planta" size="lg">
        <MapGuide />
      </Modal>
      <Modal
        open={entry !== null}
        onClose={() => setEntry(null)}
        title="Nova entrada no estoque"
        subtitle="Produto, quantidade em litros e posição no galpão"
        size="lg"
      >
        {entry && (
          <ContainerForm
            products={products.data ?? []}
            types={types.data ?? []}
            initialProductId={entry.productId}
            initialWarehouseId={warehouseId}
            initialLocation={entry.location}
            onProductCreated={addProduct}
            onSaved={handleCreated}
            onCancel={() => setEntry(null)}
          />
        )}
      </Modal>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.type_name} ${selected.code}` : ''}
        subtitle={selected?.location_code}
        size="md"
      >
        {selected && <ContainerPanel key={selected.id} container={selected} onChanged={handleChanged} />}
      </Modal>
    </div>
  );
}
