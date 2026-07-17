
export enum ApprovalStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected',
  Completed = 'Completed'
}

export enum TransactionType {
  Receive = 'Receive',
  Issue = 'Issue',
}

export enum RequestStatus {
  Draft = 'Draft',
  Submitted = 'Submitted',
  Updated = 'Updated',
  Confirmed = 'Confirmed',
  Rejected = 'Rejected',
  Processing = 'Processing',
  Completed = 'Completed',
  Cancelled = 'Cancelled'
}

export enum OrderStatus {
  Draft = 'Draft',
  Submitted = 'Submitted',
  Confirmed = 'Confirmed',
  Approved = 'Approved',
  Updated = 'Updated',
  Completed = 'Completed',
  Cancelled = 'Cancelled'
}

export type PartType = 'spare_parts' | 'inventory_parts' | 'asset_parts' | 'accessories' | 'components' | 'licenses' | 'kits';


export interface Category {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  module?: 'spare_parts' | 'inventory_parts' | 'asset_parts' | null;
  user_id: string;
  created_at: string;
}

export interface Group {
  id: string;
  code: string;
  name: string;
  category_id: string;
  user_id: string;
  created_at: string;
  useful_life?: number;
  categories?: { id: string, name: string, code: string, module?: string | null };
}

export interface Subgroup {
  id: string;
  code: string;
  name: string;
  group_id: string;
  user_id: string;
  created_at: string;
}

export interface Location {
  id: string;
  code: string;
  name: string;
  user_id: string;
  created_at: string;
  address?: string;
  image_url?: string;
}

export interface Stock {
  id: string;
  code: string;
  name: string;
  user_id: string;
  created_at: string;
}

export interface Type {
  id: string;
  code: string;
  name: string;
  user_id: string;
  created_at: string;
  category?: 'S-TYPE' | 'I-TYPE' | 'A-TYPE';
}

export interface Uom {
  id: string;
  code: string;
  name: string;
}

export interface Currency {
    code: string;
    name: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  user_id?: string;
  created_at?: string;
}

export interface Color {
  id: string;
  name: string;
  code?: string;
}

export interface Project {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  code?: string;
}

export interface Floor {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  code?: string;
}

export interface Supplier {
  id: string;
  created_at: string;
  user_id?: string;
  supplier_company_name?: string;
  score?: number;
  grade?: string;
  coordinator_name?: string;
  phone_number?: string;
  email?: string;
  location?: string;
  office_address?: string;
  department?: string;
  remarks?: string;

  // New fields from image
  image_url?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  fax?: string;
  url?: string;
}

export interface Model {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  notes?: string;
}

export interface Manufacturer {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  url?: string;
  support_url?: string;
  phone?: string;
  email?: string;
  notes?: string;
  image_url?: string;
}

export interface Employee {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  email: string;
  department_id?: string;
  project_id?: string;
  title?: string;
  location_id?: string;
  manager_id?: string;
  badge_number?: string;
  notes?: string;
  archived?: boolean;
}

export interface SparePart {
  id: string;
  user_id: string;
  created_at: string;
  
  item_code?: string;
  item_name?: string;
  image_url?: string;
  
  asset_description?: string;
  additional_information?: string;
  
  group_id?: string;
  category_id?: string;
  subgroup_id?: string;
  location_id?: string;
  stock_id?: string;
  stock_name?: string;
  uom_id?: string;
  project_id?: string;
  floor_id?: string;
  
  opening_balance_quantity?: number;
  opening_balance_value?: number;
  received_quantity?: number;
  total_quantity?: number;
  original_currency?: string;
  monthly_received_value?: number;
  cumulative_received_value?: number;
  exchange_rate?: number;
  equivalent_in_usd?: number;
  unit_price_usd?: number;
  issued_quantity?: number;
  issued_value_usd?: number;
  remaining_quantity?: number;
  remaining_value_usd?: number;
  status?: string;
  condition?: string;
  item_barcode?: string;
  recorded_by?: string;
  record_date?: string;

  // Asset specific fields
  type_id?: string;
  color_id?: string;
  department_id?: string;
  owner?: string;
  asset_po_number?: string;
  purchase_value?: number;
  purchase_date?: string;
  receive_date?: string;
  expire_date?: string;
  expected_return_date?: string;
  manufacturer?: string;
  depreciation?: number;
  useful_life?: number;
  model_number?: string;
  end_of_life_date?: string;
  supplier?: string;
  minimum_quantity?: number;
  cpu?: string;
  gpu?: string;
  operating_system?: string;
  ram?: string;
  screen_size?: string;
  storage_size?: string;
  size?: string;
  notes?: string;
  asset_name?: string;
  serial_number?: string;
  warranty_expiry?: string;
  warranty_period?: number;
  order_number?: string;

  license_plate?: string;
  engine_no?: string;
  vin?: string;
  brand?: string;
  vehicle_model?: string;
  year?: number;
  mileage?: number;

  mac_address?: string;
  ip_address?: string;
  hostname?: string;

  dispose_date?: string;
  disposed_by?: string;
  location_details?: string;

  // Joined fields
  groups?: {
    id: string;
    name: string;
    code: string;
    category_id: string;
    useful_life?: number;
    categories?: {
      id: string;
      name: string;
      code: string;
      module?: string | null;
    }
  } | null;
  subgroups?: Subgroup | null;
  locations?: { id: string, name: string; code: string; } | null;
  stocks?: { id: string, name: string, code: string } | null;
  types?: { id: string, name: string, code: string } | null;
  uom?: { id: string, name: string, code: string } | null;
  departments?: { id: string, name: string, code: string } | null;
  colors?: { id: string, name: string } | null;
  projects?: { name: string, id?: string, code?: string } | null;
  floors?: { name: string, id?: string, code?: string } | null;
}

export interface Condition {
  id: string;
  name: string;
  user_id?: string;
  created_at?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  created_at: string;

  transaction_type: 'Receive' | 'Issue';
  part_type?: PartType;

  // Shared fields
  item_code?: string;
  item_name?: string;
  image_url?: string;
  group_code?: string;
  group_name?: string;
  category_code?: string;
  category_name?: string;
  unit_of_measure?: string;
  unit_price?: number;
  currency?: string;
  exchange_rate?: number;
  equivalent_in_usd?: number;
  location_id?: string;
  location_name?: string;
  department_name?: string;
  floor_name?: string;
  approval_status?: ApprovalStatus;
  approver_email?: string;
  approval_date?: string;
  remarks?: string;
  condition?: string;
  photo_url?: string;
  
  // Receive-specific fields
  pr_code?: string;
  received_quantity?: number;
  total_price?: number;
  total_price_lak?: number;
  exchange_input?: number;
  exchange_multiplier?: number;
  received_by?: string;
  receiving_type?: string;
  receiving_datetime?: string;
  exchange_id?: string;
  
  // Issue-specific fields
  issued_quantity?: number;
  total_price_usd?: number;
  requested_by?: string;
  issued_by?: string;
  issue_date?: string;
  issue_time?: string;

  // Transfer-specific fields
  transferred_quantity?: number;
  source_location_name?: string;
  destination_location_name?: string;
  transfer_date?: string;
  transferred_by?: string;

  // Universal
  remaining_quantity?: number;
}

export interface PurchaseRequest {
  id: string;
  user_id: string;
  created_at: string;
  request_date: string;
  status: RequestStatus;
  total_items: number;
  total_cost?: number;
  submitted_by?: string;
  updated_by?: string;
  approved_by?: string;
  approved_date?: string;
  location_id?: string;
  locations?: { name: string; code: string; };
  updated_date?: string;
  order_date: string;
  purchase_request_items: PurchaseRequestItem[];
}

export interface PurchaseRequestItem {
  id: string;
  purchase_request_id: string;
  spare_part_id: string; // This is the original part ID for reference
  quantity: number;
  quantity_ordered?: number;
  unit_price?: number;
  total_price?: number;
  currency?: string;
  notes?: string;
  created_at: string;
  item_name?: string;
  image_url?: string;
  status?: RequestStatus;
  part_type?: PartType;
  unit_of_measure?: string;
  item_code?: string;
}

export interface PurchaseOrder {
  id: string;
  user_id: string;
  created_at: string;
  order_date: string;
  status: OrderStatus;
  total_items: number;
  total_cost?: number; // Optional, can be calculated
  supplier_info?: string;
  confirmed_date?: string;
  purchase_order_items: PurchaseOrderItem[];
  submitted_by?: string;
  updated_by?: string;
  confirmed_by?: string;
  location_id?: string;
  locations?: { name: string; code: string; };
  updated_date?: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchase_order_id: string;
  spare_part_id: string; // This is the original part ID for reference
  quantity: number;
  quantity_received?: number;
  unit_price?: number;
  total_price?: number;
  currency?: string;
  notes?: string;
  created_at: string;
  item_name?: string;
  image_url?: string;
  purchase_request_id?: string; // To link back to the PR
  part_type?: PartType;
  unit_of_measure?: string;
  item_code?: string;
}

export interface License {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  product: string;
  manufacturer?: string;
  category_id?: string;
  license_key?: string;
  serial_number?: string;
  purchase_date?: string;
  purchase_cost?: number;
  purchase_currency?: string;
  exchange_rate?: number;
  equivalent_in_usd?: number;
  order_number?: string;
  expiration_date?: string;
  total_seats: number;
  notes?: string;
  supplier?: string;
  image_url?: string;
  reorder_threshold?: number;
  
  auto_renewal_enabled?: boolean;
  location_id?: string;
  department_id?: string;
  depreciation?: number;
  license_email?: string; 
  
  // Joined/calculated fields
  categories?: Category | null;
  assignments?: LicenseAssignment[];
  locations?: Location | null;
  departments?: Department | null;
}

export interface LicenseAssignment {
    id: string;
    created_at: string;
    license_id: string;
    asset_id?: string;
    project_id?: string;
    employee_name?: string;
    notes?: string;
    user_id?: string;
}

export interface Status {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  status_type?: 'pending' | 'deployable' | 'undeployable' | 'archived' | 'deployed' | 'missing' | 'disposed' | 'repaired' | 'broken' | 'lost_or_stolen';
  notes?: string;
  show_in_nav?: boolean;
}

export interface Depreciation {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  duration_months?: number;
  minimum_value?: number;
  notes?: string;
}

export interface Kit {
  id: string;
  created_at: string;
  user_id?: string;
  name: string;
  notes?: string;
  kit_items: KitItem[];
}

export interface KitItem {
  id: string;
  created_at: string;
  kit_id: string;
  part_type: PartType;
  item_code: string;
  quantity: number;
}

export interface AssetMaintenance {
  id: string;
  created_at: string;
  user_id?: string;
  asset_id: string;
  maintenance_type?: 'Software' | 'Maintenance' | 'Repair' | 'Upgrade' | 'PAT Test';
  title?: string;
  start_date?: string;
  completion_date?: string;
  cost?: number;
  currency?: string;
  supplier_id?: string;
  notes?: string;
  attachment_url?: string;

  // Joined fields
  asset_parts?: { id: string; asset_name: string; item_code: string; } | null;
  suppliers?: { id: string; supplier_company_name: string; } | null;
}

export interface AssetAttachment {
  id: string;
  created_at: string;
  user_id: string;
  asset_id: string;
  file_name: string;
  file_url: string;
  notes?: string;
}

export interface LicenseAttachment {
  id: string;
  created_at: string;
  user_id: string;
  license_id: string;
  file_name: string;
  file_url: string;
  notes?: string;
}

export interface AssetInspection {
  id: string;
  created_at: string;
  user_id: string;
  asset_id: string;
  batch_id: string;
  project_id: string;
  status: string;
  condition?: string;
  condition_rating?: string;
  location_correct: boolean;
  actual_location?: string;
  mileage?: number;
  plate_verified?: boolean;
  notes?: string;
  photo_url?: string;
  inspector_email?: string;
}
