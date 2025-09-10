
-- Drop old tables if they exist
DROP TABLE IF EXISTS received_parts;
DROP TABLE IF EXISTS issued_parts;
DROP TABLE IF EXISTS spare_parts;
DROP TABLE IF EXISTS groups;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS locations;
DROP TABLE IF EXISTS stocks;

-- Create Categories Table
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Groups Table
CREATE TABLE groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    category_id UUID REFERENCES categories(id),
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Locations Table
CREATE TABLE locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Stocks Table
CREATE TABLE stocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Spare Parts Table (Catalog)
CREATE TABLE spare_parts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    
    item_code TEXT UNIQUE,
    item_name TEXT,
    image_url TEXT,
    
    group_id UUID REFERENCES groups(id),
    location_id UUID REFERENCES locations(id),
    stock_id UUID REFERENCES stocks(id),
    
    opening_balance_quantity NUMERIC,
    opening_balance_value NUMERIC,
    received_quantity NUMERIC,
    total_quantity NUMERIC,
    unit_of_measure TEXT,
    original_currency TEXT,
    monthly_received_value NUMERIC,
    cumulative_received_value NUMERIC,
    exchange_rate NUMERIC,
    equivalent_in_usd NUMERIC,
    unit_price_usd NUMERIC,
    issued_quantity NUMERIC,
    issued_value_usd NUMERIC,
    remaining_quantity NUMERIC,
    remaining_value_usd NUMERIC,
    status TEXT,
    item_barcode TEXT,
    recorded_by TEXT,
    record_date DATE
);

-- Create Unified Transactions Table
CREATE TYPE transaction_type AS ENUM ('Receive', 'Issue');
CREATE TYPE approval_status AS ENUM ('Pending', 'Approved', 'Rejected');

CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),

    transaction_type transaction_type NOT NULL,

    -- Shared fields
    item_code TEXT,
    item_name TEXT,
    image_url TEXT,
    group_code TEXT,
    group_name TEXT,
    category_code TEXT,
    category_name TEXT,
    unit_of_measure TEXT,
    unit_price NUMERIC,
    currency TEXT,
    exchange_rate NUMERIC,
    equivalent_in_usd NUMERIC,
    location_code TEXT,
    approval_status approval_status,
    approver_email TEXT,
    approval_date DATE,
    remarks TEXT,

    -- Receive-specific fields
    pr_code TEXT,
    received_quantity NUMERIC,
    total_price NUMERIC,
    total_price_lak NUMERIC,
    exchange_input NUMERIC,
    exchange_multiplier NUMERIC,
    received_by TEXT,
    receiving_type TEXT,
    receiving_datetime TIMESTAMPTZ,
    exchange_id TEXT,

    -- Issue-specific fields
    remaining_quantity NUMERIC,
    issued_quantity NUMERIC,
    total_price_usd NUMERIC,
    requested_by TEXT,
    issued_by TEXT,
    issue_date DATE,
    issue_time TEXT
);

-- RLS Policies for new tables
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow authenticated user to access categories" ON categories FOR ALL TO authenticated USING (auth.uid() = user_id);

ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow authenticated user to access groups" ON groups FOR ALL TO authenticated USING (auth.uid() = user_id);

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow authenticated user to access locations" ON locations FOR ALL TO authenticated USING (auth.uid() = user_id);

ALTER TABLE stocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow authenticated user to access stocks" ON stocks FOR ALL TO authenticated USING (auth.uid() = user_id);

ALTER TABLE spare_parts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow authenticated user to access spare_parts" ON spare_parts FOR ALL TO authenticated USING (auth.uid() = user_id);

ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow authenticated user to access transactions" ON transactions FOR ALL TO authenticated USING (auth.uid() = user_id);
