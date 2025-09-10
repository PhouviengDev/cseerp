
export enum ApprovalStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected'
}

export interface Category {
  id: string;
  code: string;
  name: string;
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
}

export interface Location {
  id: string;
  code: string;
  name: string;
  user_id: string;
  created_at: string;
}

export interface Stock {
  id: string;
  code: string;
  name: string;
  user_id: string;
  created_at: string;
}

export interface SparePart {
  id: string;
  user_id: string;
  created_at: string;
  
  item_code?: string;
  item_name?: string;
  image_url?: string;
  
  group_id?: string;
  location_id?: string;
  stock_id?: string;
  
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

  // Joined fields
  groups?: { name: string, categories?: { name: string } };
  locations?: { name: string };
  stocks?: { name: string };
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
