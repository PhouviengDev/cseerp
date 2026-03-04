
-- MISSING RELATIONSHIPS SETUP
-- Run this in your Supabase SQL Editor to enable formal joins between employees and projects

-- 1. Ensure the project_id column exists on employees (it likely does)
-- ALTER TABLE employees ADD COLUMN IF NOT EXISTS project_id UUID;

-- 2. Add the foreign key relationship
ALTER TABLE employees
ADD CONSTRAINT fk_employees_projects
FOREIGN KEY (project_id)
REFERENCES projects(id)
ON DELETE SET NULL;

-- 3. Verify relationships
-- After running this, PostgREST will allow queries like:
-- supabase.from('employees').select('*, projects(*)')
