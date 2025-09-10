-- Create a custom type for the approval status enum
CREATE TYPE approval_status AS ENUM ('Pending', 'Approved', 'Rejected');

-- Create the received_parts table
CREATE TABLE public.received_parts (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    user_id uuid NULL,
    item_code text NULL,
    item_name text NULL,
    group_code text NULL,
    group_name text NULL,
    category_code text NULL,
    category_name text NULL,
    pr_code text NULL,
    received_quantity integer NULL,
    unit_of_measure text NULL,
    unit_price numeric NULL,
    total_price numeric NULL,
    total_price_lak numeric NULL,
    currency text NULL,
    exchange_input numeric NULL,
    exchange_multiplier numeric NULL,
    equivalent_in_usd numeric NULL,
    received_by text NULL,
    receiving_type text NULL,
    location_code text NULL,
    receiving_datetime timestamp with time zone NULL,
    approval_status approval_status NULL DEFAULT 'Pending'::approval_status,
    approver_email text NULL,
    approval_date date NULL,
    exchange_id text NULL,
    remarks text NULL,
    image_url text NULL,
    CONSTRAINT received_parts_pkey PRIMARY KEY (id),
    CONSTRAINT received_parts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);

-- Enable Row Level Security
ALTER TABLE public.received_parts ENABLE ROW LEVEL SECURITY;

-- Create policies for RLS
CREATE POLICY "Allow authenticated users to read received_parts" ON public.received_parts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow individual users to create their own received_parts" ON public.received_parts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Allow individual users to update their own received_parts" ON public.received_parts FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Allow individual users to delete their own received_parts" ON public.received_parts FOR DELETE TO authenticated USING (auth.uid() = user_id);
