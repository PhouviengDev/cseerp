
CREATE TABLE public.issued_parts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    item_code text,
    item_name text,
    group_code text,
    group_name text,
    category_code text,
    category_name text,
    remaining_quantity real,
    issued_quantity real,
    unit_of_measure text,
    unit_price real,
    total_price_usd real,
    currency text,
    exchange_rate real,
    equivalent_in_usd real,
    requested_by text,
    issued_by text,
    location_code text,
    issue_date date,
    issue_time time without time zone,
    approval_status text,
    approver_email text,
    approval_date date,
    image_url text,
    remarks text
);

ALTER TABLE public.issued_parts OWNER TO postgres;

ALTER TABLE ONLY public.issued_parts
    ADD CONSTRAINT issued_parts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.issued_parts
    ADD CONSTRAINT issued_parts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);

ALTER TABLE public.issued_parts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated user to access issued parts" ON public.issued_parts FOR ALL TO authenticated USING ((auth.uid() = user_id));
