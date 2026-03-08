import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, Plus, Truck, Calendar, IndianRupee, FileText, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import PanelTeamSection from './PanelTeamSection';
import DispatchDialog from './DispatchDialog';

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  planning: { label: 'Planning', color: 'bg-blue-500/10 text-blue-600 border-blue-300' },
  assembly: { label: 'Assembly', color: 'bg-orange-500/10 text-orange-600 border-orange-300' },
  testing: { label: 'Testing', color: 'bg-purple-500/10 text-purple-600 border-purple-300' },
  ready: { label: 'Ready', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-300' },
  dispatched: { label: 'Dispatched', color: 'bg-indigo-500/10 text-indigo-600 border-indigo-300' },
};

interface PanelDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: any;
  bomItems: any[];
  teamMembers: any[];
  employees: any[];
  materials: any[];
  inventory: any[];
  onRefresh: () => void;
  onRefreshTeam: () => void;
}

const PanelDetailDialog = ({
  open, onOpenChange, project, bomItems, teamMembers, employees, materials, inventory, onRefresh, onRefreshTeam,
}: PanelDetailDialogProps) => {
  const { user } = useAuth();
  const [consuming, setConsuming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [dispatchDialogOpen, setDispatchDialogOpen] = useState(false);

  // BOM Add
  const [bomDialogOpen, setBomDialogOpen] = useState(false);
  const [bomMaterialId, setBomMaterialId] = useState('');
  const [bomQty, setBomQty] = useState('1');

  const bomConsumedPercent = useMemo(() => {
    if (!bomItems.length) return 0;
    return Math.round((bomItems.filter(b => b.is_consumed).length / bomItems.length) * 100);
  }, [bomItems]);

  const getAvailableStock = (materialId: string) =>
    inventory.filter(i => i.material_id === materialId).reduce((s, i) => s + (i.quantity || 0), 0);

  const nextStatuses = (current: string) => {
    const flow: Record<string, string[]> = {
      planning: ['assembly'], assembly: ['testing'], testing: ['ready'], ready: ['dispatched'],
    };
    return flow[current] || [];
  };

  const handleAddBOM = async () => {
    if (!bomMaterialId) { toast.error('Material is required'); return; }
    if (!bomQty || parseInt(bomQty) <= 0) { toast.error('Valid quantity required'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('panel_bom').insert({
        panel_project_id: project.id,
        material_id: bomMaterialId,
        quantity_required: parseInt(bomQty),
      });
      if (error) throw error;
      toast.success('Material added to BOM');
      setBomDialogOpen(false);
      setBomMaterialId(''); setBomQty('1');
      onRefresh();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add');
    } finally {
      setSaving(false);
    }
  };

  const handleConsumeMaterial = async (bomItem: any) => {
    setConsuming(true);
    try {
      const matInventory = inventory.filter(i => i.material_id === bomItem.material_id);
      const totalStock = matInventory.reduce((s: number, i: any) => s + (i.quantity || 0), 0);
      const qtyToConsume = bomItem.quantity_required - bomItem.quantity_consumed;

      if (qtyToConsume <= 0) { toast.info('Already fully consumed'); return; }
      if (totalStock < qtyToConsume) { toast.error(`Insufficient stock! Need ${qtyToConsume}, have ${totalStock}`); return; }

      let remaining = qtyToConsume;
      for (const inv of matInventory) {
        if (remaining <= 0) break;
        const deduct = Math.min(inv.quantity || 0, remaining);
        if (deduct > 0) {
          await supabase.from('inventory').update({ quantity: (inv.quantity || 0) - deduct }).eq('id', inv.id);
          remaining -= deduct;
        }
      }

      await supabase.from('panel_bom').update({
        quantity_consumed: bomItem.quantity_required,
        is_consumed: true,
        consumed_at: new Date().toISOString(),
      }).eq('id', bomItem.id);

      const material = materials.find(m => m.id === bomItem.material_id);
      await supabase.from('material_history').insert({
        action_type: 'outward',
        material_id: bomItem.material_id,
        material_name: material?.name,
        quantity: qtyToConsume,
        performed_by: user?.email || 'System',
        remarks: `Consumed for panel: ${project.name}`,
        site_id: project.site_id,
        site_name: project.sites?.name,
        created_by: user?.id || null,
      });

      toast.success('Material consumed for panel assembly');
      onRefresh();
    } catch (error: any) {
      toast.error(error.message || 'Failed to consume');
    } finally {
      setConsuming(false);
    }
  };

  const handleStatusChange = async () => {
    if (!newStatus || !project) return;
    setSaving(true);
    try {
      const updateData: any = { status: newStatus };
      if (newStatus === 'assembly') updateData.started_at = new Date().toISOString();
      if (newStatus === 'ready') updateData.completed_at = new Date().toISOString();

      const { error } = await supabase.from('panel_projects').update(updateData).eq('id', project.id);
      if (error) throw error;
      toast.success(`Status updated to ${STATUS_CONFIG[newStatus]?.label}`);
      setStatusDialogOpen(false);
      onRefresh();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  if (!project) return null;

  const isDispatched = project.status === 'dispatched';

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {project.name}
              <Badge variant="outline" className={STATUS_CONFIG[project.status]?.color}>
                {STATUS_CONFIG[project.status]?.label}
              </Badge>
              {project.priority && project.priority !== 'normal' && (
                <Badge variant={project.priority === 'urgent' ? 'destructive' : 'secondary'} className="text-[10px]">
                  {project.priority.toUpperCase()}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>{project.panel_type} • Site: {project.sites?.name || '-'}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Project Info Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              {project.client_name && (
                <div className="flex items-start gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div><p className="text-muted-foreground text-xs">Client</p><p className="font-medium">{project.client_name}</p></div>
                </div>
              )}
              {project.purpose && (
                <div className="flex items-start gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div><p className="text-muted-foreground text-xs">Purpose</p><p className="font-medium">{project.purpose}</p></div>
                </div>
              )}
              {project.project_reference && (
                <div className="flex items-start gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div><p className="text-muted-foreground text-xs">PO / Ref</p><p className="font-medium">{project.project_reference}</p></div>
                </div>
              )}
              {project.estimated_completion_date && (
                <div className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div><p className="text-muted-foreground text-xs">Expected By</p><p className="font-medium">{new Date(project.estimated_completion_date).toLocaleDateString('en-IN')}</p></div>
                </div>
              )}
              {project.total_cost && (
                <div className="flex items-start gap-2">
                  <IndianRupee className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div><p className="text-muted-foreground text-xs">Est. Cost</p><p className="font-medium">₹{Number(project.total_cost).toLocaleString('en-IN')}</p></div>
                </div>
              )}
            </div>

            {/* Dispatch Info */}
            {isDispatched && (
              <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-500/5 space-y-1 text-sm">
                <p className="font-semibold text-indigo-700">Dispatched</p>
                {project.dispatched_at && <p className="text-xs">Date: {new Date(project.dispatched_at).toLocaleDateString('en-IN')}</p>}
                {project.dispatched_vehicle_no && <p className="text-xs">Vehicle: {project.dispatched_vehicle_no}</p>}
                {project.dispatch_remarks && <p className="text-xs">Remarks: {project.dispatch_remarks}</p>}
              </div>
            )}

            {/* BOM Progress */}
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-muted rounded-full h-3 overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${bomConsumedPercent}%` }} />
              </div>
              <span className="text-sm font-bold">{bomConsumedPercent}%</span>
            </div>

            {/* Status Change */}
            {nextStatuses(project.status).length > 0 && (
              <div className="flex gap-2">
                {nextStatuses(project.status).map(s => (
                  s === 'dispatched' ? (
                    <Button key={s} variant="outline" size="sm" onClick={() => setDispatchDialogOpen(true)}>
                      <Truck className="h-3 w-3 mr-1" /> Dispatch Panel
                    </Button>
                  ) : (
                    <Button key={s} variant="outline" size="sm" onClick={() => { setNewStatus(s); setStatusDialogOpen(true); }}>
                      Move to {STATUS_CONFIG[s]?.label}
                    </Button>
                  )
                ))}
              </div>
            )}

            {/* Team Members */}
            <PanelTeamSection
              projectId={project.id}
              teamMembers={teamMembers}
              employees={employees}
              isDispatched={isDispatched}
              onRefresh={onRefreshTeam}
            />

            {/* BOM Table */}
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Bill of Materials ({bomItems.length})</h3>
              {!isDispatched && (
                <Button size="sm" variant="outline" onClick={() => setBomDialogOpen(true)}>
                  <Plus className="h-3 w-3 mr-1" />Add Material
                </Button>
              )}
            </div>

            {bomItems.length === 0 ? (
              <p className="text-center text-muted-foreground py-6">No materials added yet.</p>
            ) : (
              <div className="space-y-2">
                {bomItems.map(bom => {
                  const stock = getAvailableStock(bom.material_id);
                  const needed = bom.quantity_required - bom.quantity_consumed;
                  return (
                    <div key={bom.id} className={cn("flex items-center justify-between p-3 rounded-xl border", bom.is_consumed ? 'bg-emerald-500/5 border-emerald-200' : 'bg-background')}>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{bom.materials?.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Required: {bom.quantity_required} {bom.materials?.unit} • Stock: {stock} • Consumed: {bom.quantity_consumed}
                        </p>
                      </div>
                      {bom.is_consumed ? (
                        <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-200">
                          <CheckCircle2 className="h-3 w-3 mr-1" />Done
                        </Badge>
                      ) : (
                        <Button size="sm" variant={stock >= needed ? 'default' : 'outline'} disabled={consuming || stock < needed} onClick={() => handleConsumeMaterial(bom)}>
                          {consuming ? <Loader2 className="h-3 w-3 animate-spin" /> : `Consume (${needed})`}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Description/Notes */}
            {(project.description || project.notes) && (
              <div className="pt-2 space-y-1">
                {project.description && <p className="text-xs text-muted-foreground">{project.description}</p>}
                {project.notes && <p className="text-xs text-muted-foreground italic">Notes: {project.notes}</p>}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add BOM Material Dialog */}
      <Dialog open={bomDialogOpen} onOpenChange={setBomDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Add Material to BOM</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Material *</Label>
              <Select value={bomMaterialId} onValueChange={setBomMaterialId}>
                <SelectTrigger><SelectValue placeholder="Select material" /></SelectTrigger>
                <SelectContent>
                  {materials.map(m => (
                    <SelectItem key={m.id} value={m.id}>{m.name} (Stock: {getAvailableStock(m.id)})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantity Required *</Label>
              <Input type="number" min="1" value={bomQty} onChange={(e) => setBomQty(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBomDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAddBOM} disabled={saving}>
              {saving && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}Add
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Status Change Confirmation */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Change Status</DialogTitle>
            <DialogDescription>Move panel to <strong>{STATUS_CONFIG[newStatus]?.label}</strong>?</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleStatusChange} disabled={saving}>
              {saving && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dispatch Dialog */}
      <DispatchDialog
        open={dispatchDialogOpen}
        onOpenChange={setDispatchDialogOpen}
        project={project}
        employees={employees}
        userId={user?.id}
        userEmail={user?.email}
        onDispatched={onRefresh}
      />
    </>
  );
};

export default PanelDetailDialog;
