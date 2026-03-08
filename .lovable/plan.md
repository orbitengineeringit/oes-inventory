

## Panel Assembly Module - Comprehensive Enhancement

### Current State
The `panel_projects` table has basic fields: name, panel_type, site_id, assigned_to (single text), description, status, timestamps. Missing critical real-world tracking fields.

### What Needs to Be Added

**Database Changes (panel_projects table):**
- `priority` (text) - urgent/high/normal/low
- `estimated_completion_date` (date) - expected deadline
- `purpose` (text) - kisliye bana rahe hain (Installation, Replacement, New Project, AMC, Demo)
- `client_name` (text) - client ka naam
- `project_reference` (text) - PO/Work Order number
- `dispatched_by_employee_id` (uuid, FK employees) - kon leke gaya
- `dispatched_vehicle_no` (text) - vehicle number for dispatch
- `dispatch_remarks` (text) - dispatch notes
- `total_cost` (numeric) - estimated panel cost
- `notes` (text) - internal notes/remarks

**New table: `panel_team_members`** - Multiple employees assigned to a panel project
- `panel_project_id` (uuid, FK panel_projects)
- `employee_id` (uuid, FK employees)
- `role` (text) - Assembler, Wiring, Testing, Supervisor
- `assigned_at` (timestamptz)

**UI Changes:**

1. **Create Dialog** - Add fields: priority, estimated completion date, purpose, client name, project reference, total cost estimate, multi-employee team assignment

2. **Detail View** - Enhanced sections:
   - Project info card (site, client, purpose, PO ref, priority, dates, cost)
   - Team Members section (add/view assigned employees with roles)
   - BOM section (existing)
   - Dispatch section (when dispatching: select employee who's taking it, vehicle no, remarks)
   - Timeline/Activity log

3. **Table Columns** - Add priority badge, estimated date, team count

4. **Dispatch Flow** - When moving to "dispatched", require: dispatched_by employee, vehicle number, dispatch remarks

### Implementation Steps

1. **Migration**: Add columns to `panel_projects`, create `panel_team_members` table with RLS
2. **Update PanelAssembly.tsx**: 
   - Fetch employees list
   - Enhanced create form with new fields
   - Team members management in detail view
   - Dispatch flow with required fields
   - Richer detail view with all project info
3. Types will auto-update

### Technical Notes
- `panel_team_members` uses same RLS pattern as other tables (authenticated can CRUD)
- Employee selection uses existing `employees` table
- All new columns nullable with defaults so existing data isn't broken

