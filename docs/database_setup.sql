-- Safe script to add project relationship to employees
-- Run this in your Supabase SQL Editor

-- 1. Ensure the project_id column exists on the employees table
ALTER TABLE employees ADD COLUMN IF NOT EXISTS project_id UUID;

-- 2. Add the foreign key constraint safely
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_employees_projects' 
        AND table_name = 'employees'
    ) THEN
        ALTER TABLE employees 
        ADD CONSTRAINT fk_employees_projects 
        FOREIGN KEY (project_id) 
        REFERENCES projects(id) 
        ON DELETE SET NULL;
    END IF;
END $$;

-- 3. Create an index for better performance on joins
CREATE INDEX IF NOT EXISTS idx_employees_project_id ON employees(project_id);