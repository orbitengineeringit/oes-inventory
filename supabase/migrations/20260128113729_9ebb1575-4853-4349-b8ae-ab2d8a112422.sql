-- Add new enum value 'office_site' to employee_status
ALTER TYPE employee_status ADD VALUE IF NOT EXISTS 'office_site';