

## Plan: Enhanced "New Panel Project" Dialog

### What's needed
The Create Panel Dialog currently only captures project metadata. User wants to **select team members and BOM items (materials) all in one go** during project creation itself, instead of having to open the project detail afterward.

Inventory auto-subtraction on BOM consumption already works in PanelDetailDialog — no changes needed there.

### Changes

**1. Update `CreatePanelDialog.tsx`**
- Add `employees`, `materials`, `inventory` props
- Add **Team Members section**: multi-row list where user can add employee + role pairs (Assembler, Wiring, Testing, Supervisor, Helper). Each row has employee select + role select + remove button. "Add Member" button adds a new row.
- Add **BOM Items section**: multi-row list where user can add material + quantity pairs. Each row has searchable material select (using existing `SearchableMaterialSelect`) + quantity input + available stock display + remove button. "Add Material" button adds a new row.
- On create: insert `panel_projects` first, then batch insert `panel_team_members` and `panel_bom` rows using the returned project ID.

**2. Update `PanelAssembly.tsx`**
- Pass `employees`, `materials`, `inventory` props to `CreatePanelDialog`

### UI Layout (inside existing dialog, after Notes field)
```text
┌─────────────────────────────────────┐
│ Team Members                   [+Add]│
│ ┌─────────────┬──────────┬──┐       │
│ │ Employee ▼   │ Role ▼   │ ✕│       │
│ │ Employee ▼   │ Role ▼   │ ✕│       │
│ └─────────────┴──────────┴──┘       │
│                                      │
│ Bill of Materials              [+Add]│
│ ┌─────────────┬─────┬───────┬──┐    │
│ │ Material ▼   │ Qty │ Stock │ ✕│    │
│ │ Material ▼   │ Qty │ Stock │ ✕│    │
│ └─────────────┴─────┴───────┴──┘    │
└─────────────────────────────────────┘
```

No database changes needed — tables `panel_team_members` and `panel_bom` already exist.

