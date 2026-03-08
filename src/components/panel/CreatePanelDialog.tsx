import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchableMaterialSelect } from '@/components/ui/searchable-material-select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Plus, X, Users, Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface CreatePanelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sites: any[];
  employees: any[];
  materials: any[];
  inventory: any[];
  userId?: string;
  onCreated: () => void;
}

const PANEL_TYPES = ['PLC Panel', 'Control Panel', 'MCC Panel', 'VFD Panel', 'Distribution Panel', 'Custom Panel'];
const PURPOSES = ['Installation', 'Replacement', 'New Project', 'AMC', 'Demo', 'Repair', 'Other'];
const PRIORITIES = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
  { value: 'low', label: 'Low' },
];
const TEAM_ROLES = ['Assembler', 'Wiring', 'Testing', 'Supervisor', 'Helper'];

interface TeamRow { employeeId: string; role: string; }
interface BomRow { materialId: string; quantity: number; }

const CreatePanelDialog = ({ open, onOpenChange, sites, employees, materials, inventory, userId, onCreated }: CreatePanelDialogProps) => {
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [panelType, setPanelType] = useState('PLC Panel');
  const [siteId, setSiteId] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('normal');
  const [purpose, setPurpose] = useState('');
  const [clientName, setClientName] = useState('');
  const [projectReference, setProjectReference] = useState('');
  const [estimatedDate, setEstimatedDate] = useState('');
  const [totalCost, setTotalCost] = useState('');
  const [notes, setNotes] = useState('');
  const [teamRows, setTeamRows] = useState<TeamRow[]>([]);
  const [bomRows, setBomRows] = useState<BomRow[]>([]);

  const resetForm = () => {
    setName(''); setPanelType('PLC Panel'); setSiteId(''); setDescription('');
    setPriority('normal'); setPurpose(''); setClientName(''); setProjectReference('');
    setEstimatedDate(''); setTotalCost(''); setNotes('');
    setTeamRows([]); setBomRows([]);
  };

  const getStock = (materialId: string) => {
    const inv = inventory.find((i: any) => i.material_id === materialId);
    return inv?.quantity || 0;
  };

  const materialOptions = materials.map((m: any) => ({
    id: m.id,
    name: m.name,
    unit: m.unit,
    category_name: m.categories?.name,
  }));

  const handleCreate = async () => {
    if (!name.trim()) { toast.error('Panel name is required'); return; }
    if (!siteId) { toast.error('Site is required'); return; }
    setSaving(true);
    try {
      const { data: project, error } = await supabase.from('panel_projects').insert({
        name: name.trim(),
        panel_type: panelType,
        site_id: siteId,
        description: description.trim() || null,
        priority,
        purpose: purpose || null,
        client_name: clientName.trim() || null,
        project_reference: projectReference.trim() || null,
        estimated_completion_date: estimatedDate || null,
        total_cost: totalCost ? parseFloat(totalCost) : null,
        notes: notes.trim() || null,
        created_by: userId || null,
      }).select('id').single();
      if (error) throw error;

      const projectId = project.id;

      // Batch insert team members
      const validTeam = teamRows.filter(t => t.employeeId);
      if (validTeam.length > 0) {
        const { error: teamErr } = await supabase.from('panel_team_members').insert(
          validTeam.map(t => ({ panel_project_id: projectId, employee_id: t.employeeId, role: t.role }))
        );
        if (teamErr) console.error('Team insert error:', teamErr);
      }

      // Batch insert BOM items
      const validBom = bomRows.filter(b => b.materialId && b.quantity > 0);
      if (validBom.length > 0) {
        const { error: bomErr } = await supabase.from('panel_bom').insert(
          validBom.map(b => ({ panel_project_id: projectId, material_id: b.materialId, quantity_required: b.quantity }))
        );
        if (bomErr) console.error('BOM insert error:', bomErr);
      }

      toast.success('Panel project created');
      onOpenChange(false);
      resetForm();
      onCreated();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) resetForm(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Panel Project</DialogTitle>
          <DialogDescription>Create a new panel assembly project with team & materials</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Basic Info */}
          <div className="space-y-2">
            <Label>Panel Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. PLC Panel - Site ABC" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Panel Type</Label>
              <Select value={panelType} onValueChange={setPanelType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PANEL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Site *</Label>
              <Select value={siteId} onValueChange={setSiteId}>
                <SelectTrigger><SelectValue placeholder="Select site" /></SelectTrigger>
                <SelectContent>{sites.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Purpose</Label>
              <Select value={purpose} onValueChange={setPurpose}>
                <SelectTrigger><SelectValue placeholder="Select purpose" /></SelectTrigger>
                <SelectContent>{PURPOSES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Client Name</Label>
              <Input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Client / Company" />
            </div>
            <div className="space-y-2">
              <Label>PO / Work Order Ref</Label>
              <Input value={projectReference} onChange={(e) => setProjectReference(e.target.value)} placeholder="PO-2026-001" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Expected Completion</Label>
              <Input type="date" value={estimatedDate} onChange={(e) => setEstimatedDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Estimated Cost (₹)</Label>
              <Input type="number" min="0" value={totalCost} onChange={(e) => setTotalCost(e.target.value)} placeholder="0" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Panel details..." rows={2} />
          </div>
          <div className="space-y-2">
            <Label>Internal Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any internal notes..." rows={2} />
          </div>

          {/* Team Members Section */}
          <div className="space-y-3 border rounded-lg p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-semibold">Team Members</Label>
                {teamRows.length > 0 && <Badge variant="secondary" className="text-[10px]">{teamRows.length}</Badge>}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setTeamRows([...teamRows, { employeeId: '', role: 'Assembler' }])}>
                <Plus className="h-3 w-3 mr-1" />Add
              </Button>
            </div>
            {teamRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_auto_auto] gap-2 items-center">
                <Select value={row.employeeId} onValueChange={(v) => {
                  const updated = [...teamRows]; updated[idx].employeeId = v; setTeamRows(updated);
                }}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select employee" /></SelectTrigger>
                  <SelectContent>
                    {employees.filter(e => !teamRows.some((r, i) => i !== idx && r.employeeId === e.id)).map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={row.role} onValueChange={(v) => {
                  const updated = [...teamRows]; updated[idx].role = v; setTeamRows(updated);
                }}>
                  <SelectTrigger className="h-9 w-[120px] text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{TEAM_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => setTeamRows(teamRows.filter((_, i) => i !== idx))}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {teamRows.length === 0 && <p className="text-xs text-muted-foreground">No team members added yet</p>}
          </div>

          {/* BOM Section */}
          <div className="space-y-3 border rounded-lg p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-semibold">Bill of Materials</Label>
                {bomRows.length > 0 && <Badge variant="secondary" className="text-[10px]">{bomRows.length}</Badge>}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setBomRows([...bomRows, { materialId: '', quantity: 1 }])}>
                <Plus className="h-3 w-3 mr-1" />Add
              </Button>
            </div>
            {bomRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_80px_60px_auto] gap-2 items-center">
                <SearchableMaterialSelect
                  materials={materialOptions}
                  value={row.materialId}
                  onChange={(v) => { const updated = [...bomRows]; updated[idx].materialId = v; setBomRows(updated); }}
                  placeholder="Select material"
                />
                <Input
                  type="number" min="1" className="h-9 text-sm"
                  value={row.quantity}
                  onChange={(e) => { const updated = [...bomRows]; updated[idx].quantity = parseInt(e.target.value) || 1; setBomRows(updated); }}
                  placeholder="Qty"
                />
                <span className="text-xs text-muted-foreground text-center">
                  {row.materialId ? `${getStock(row.materialId)} avl` : '-'}
                </span>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => setBomRows(bomRows.filter((_, i) => i !== idx))}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {bomRows.length === 0 && <p className="text-xs text-muted-foreground">No materials added yet</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleCreate} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreatePanelDialog;
