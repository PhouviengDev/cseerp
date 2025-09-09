
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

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
