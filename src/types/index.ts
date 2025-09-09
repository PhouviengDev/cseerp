
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface SparePart {
  id: string;
  user_id: string;
  created_at: string;
  stock_code?: string;
  stock_name?: string;
  spare_part_type_code?: string;
  spare_part_type_name?: string;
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
  receiving_date_time?: string;
  status: ApprovalStatus;
  approver_email?: string;
  approval_date?: string;
  exchange_id?: string;
  remarks?: string;
  image_url?: string;
}
