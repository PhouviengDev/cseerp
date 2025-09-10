
export enum ApprovalStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected'
}

export interface SparePart {
  id: string;
  user_id: string;
  created_at: string;
  
  category_code?: string;
  category_name?: string;
  group_code?: string;
  group_name?: string;
  item_code?: string;
  item_name?: string;
  image_url?: string;
  location_code?: string;
  location_name?: string;
  stock_name?: string;
  stock_code?: string;
  opening_balance_quantity?: number;
  opening_balance_value?: number;
  received_quantity?: number;
  total_quantity?: number;
  unit_of_measure?: string;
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
  item_barcode?: string;
  recorded_by?: string;
  record_date?: string;
}

export interface ReceivedPart {
  id: string;
  user_id: string;
  created_at: string;

  item_code?: string;
  item_name?: string;
  group_code?: string;
  group_name?: string;
  category_code?: string;
  category_name?: string;
  pr_code?: string;
  received_quantity?: number;
  unit_of_measure?: string;
  unit_price?: number;
  total_price?: number;
  total_price_lak?: number;
  currency?: string;
  exchange_input?: number;
  exchange_multiplier?: number;
  equivalent_in_usd?: number;
  received_by?: string;
  receiving_type?: string;
  location_code?: string;
  receiving_datetime?: string;
  approval_status?: ApprovalStatus;
  approver_email?: string;
  approval_date?: string;
  exchange_id?: string;
  remarks?: string;
  image_url?: string;
}

export interface IssuedPart {
  id: string;
  user_id: string;
  created_at: string;

  item_code?: string;
  item_name?: string;
  group_code?: string;
  group_name?: string;
  category_code?: string;
  category_name?: string;
  remaining_quantity?: number;
  issued_quantity?: number;
  unit_of_measure?: string;
  unit_price?: number;
  total_price_usd?: number;
  currency?: string;
  exchange_rate?: number;
  equivalent_in_usd?: number;
  requested_by?: string;
  issued_by?: string;
  location_code?: string;
  issue_date?: string;
  issue_time?: string;
  approval_status?: ApprovalStatus;
  approver_email?: string;
  approval_date?: string;
  image_url?: string;
  remarks?: string;
}
