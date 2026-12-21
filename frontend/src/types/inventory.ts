// Tipos espelhando os schemas da API (backend/app/schemas)

export interface Sector {
  id: string;
  warehouse_id: string;
  code: string;
  name: string | null;
  rows: number;
  cols: number;
  /** Posição na planta, em unidades de posição (null = ainda não posicionado). */
  x: number | null;
  y: number | null;
  positions_total: number;
  positions_used: number;
  created_at: string;
}

export type AnnotationType = 'label' | 'aisle' | 'area' | 'icon';
export type AnnotationIcon = 'box' | 'fire' | 'max3' | 'door' | 'forklift' | 'warning';

/** Elemento desenhado na planta (etiqueta, corredor, área ou ícone). */
export interface Annotation {
  id: string;
  type: AnnotationType;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string | null;
  icon?: AnnotationIcon | null;
}

export interface LayoutInput {
  plan_width: number;
  plan_height: number;
  sectors: { id: string; x: number; y: number }[];
  annotations: Annotation[];
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  description: string | null;
  sectors: Sector[];
  positions_total: number;
  positions_used: number;
  total_volume_l: number;
  plan_width: number;
  plan_height: number;
  annotations: Annotation[];
  created_at: string;
  updated_at: string;
}

export type PlanTemplate = 'blank' | 'factory' | 'copy';

export interface WarehouseInput {
  code: string;
  name: string;
  description?: string | null;
  /** Só na criação: como começar a planta. */
  template?: PlanTemplate;
  copy_from_id?: string | null;
}

export interface SectorInput {
  code?: string;
  name?: string | null;
  rows: number;
  cols: number;
  /** Posição na planta (vazio = automático). */
  x?: number;
  y?: number;
}

export interface ContainerType {
  id: string;
  code: string;
  name: string;
  capacity_l: number;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string | null;
  manufacturer: string | null;
  composition: string | null;
  density_kg_l: number | null;
  ph: number | null;
  hazard_class: string | null;
  storage_instructions: string | null;
  min_stock_l: number;
  color: string;
  active: boolean;
  total_volume_l: number;
  containers_count: number;
  low_stock: boolean;
  created_at: string;
  updated_at: string;
}

export type ProductInput = Pick<Product, 'code' | 'name' | 'category' | 'min_stock_l'> &
  Partial<
    Pick<
      Product,
      | 'description'
      | 'manufacturer'
      | 'composition'
      | 'density_kg_l'
      | 'ph'
      | 'hazard_class'
      | 'storage_instructions'
      | 'color'
    >
  >;

export interface Container {
  id: string;
  code: string;
  status: 'active' | 'removed';
  type_id: string;
  type_code: string;
  type_name: string;
  capacity_l: number;
  volume_l: number;
  fill_pct: number;
  product_id: string;
  product_code: string;
  product_name: string;
  product_category: string;
  product_color: string;
  warehouse_id: string | null;
  warehouse_code: string;
  warehouse_name: string;
  sector_id: string;
  sector_code: string;
  row: number;
  col: number;
  position_number: number;
  location_code: string;
  location_label: string;
  lot: string | null;
  manufacture_date: string | null;
  expiry_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContainerInput {
  code?: string | null;
  type_id: string;
  product_id: string;
  sector_id: string;
  row: number;
  col: number;
  volume_l: number;
  capacity_l?: number | null;
  lot?: string | null;
  manufacture_date?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
  /** Preenchido pelo servidor com o usuário logado. */
  performed_by?: string;
}

export interface SectorMap extends Sector {
  containers: Container[];
}

export interface WarehouseMap {
  warehouse: Warehouse;
  sectors: SectorMap[];
}

export type MovementType = 'entrada' | 'saida' | 'transferencia' | 'remocao';

export interface Movement {
  id: string;
  type: MovementType;
  container_id: string;
  container_code: string;
  product_id: string;
  product_code: string;
  product_name: string;
  volume_l: number;
  from_location: string | null;
  to_location: string | null;
  performed_by: string;
  notes: string | null;
  created_at: string;
}

export interface MovementPage {
  items: Movement[];
  total: number;
}

export interface Dashboard {
  totals: {
    products: number;
    containers: number;
    warehouses: number;
    sectors: number;
    positions_total: number;
    positions_used: number;
    occupancy_pct: number;
    total_volume_l: number;
    total_capacity_l: number;
    low_stock_count: number;
    expiring_count: number;
  };
  low_stock: { product_id: string; code: string; name: string; color: string; total_volume_l: number; min_stock_l: number }[];
  volume_by_product: { product_id: string; code: string; name: string; color: string; volume_l: number; containers: number }[];
  occupancy_by_warehouse: {
    warehouse_id: string;
    code: string;
    name: string;
    positions_total: number;
    positions_used: number;
    volume_l: number;
  }[];
  expiring_soon: {
    container_id: string;
    container_code: string;
    product_name: string;
    location_code: string;
    expiry_date: string | null;
    days_left: number;
  }[];
  recent_movements: Movement[];
  generated_at: string;
}

// ------------------------------------------------------------------ acesso

export type Role = 'admin' | 'funcionario';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  created_at: string;
  last_login_at: string | null;
  /** Conta de demonstração: vê os usuários, mas não altera */
  is_demo?: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface AuthConfig {
  demo_enabled: boolean;
  demo_email?: string | null;
  demo_password?: string | null;
}
