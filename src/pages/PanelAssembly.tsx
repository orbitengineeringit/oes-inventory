import { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DataTable } from '@/components/ui/data-table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Plus, Loader2, CheckCircle2, Package, Wrench, Truck, Play, Eye, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  planning: { label: 'Planning', color: 'bg-blue-500/10 text-blue-600 border-blue-300', icon: Package },
  assembly: { label: 'Assembly', color: 'bg-orange-500/10 text-orange-600 border-orange-300', icon: Wrench },
  testing: { label: 'Testing', color: 'bg-purple-500/10 text-purple-600 border-purple-300', icon: Play },
  ready: { label: 'Ready', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-300', icon: CheckCircle2 },
  dispatched: { label: 'Dispatched', color: 'bg-indigo-500/10 text-indigo-600 border-indigo-300', icon: Truck },
};

const PanelAssembly = () => {
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [bomItems, setBomItems] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [consuming, setConsuming] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [panelType, setPanelType] = useState('PLC Panel');
  const [siteId, setSiteId] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');

  // BOM Add state
  const [bomDialogOpen, setBomDialogOpen] = useState(false);
  const [bomMaterialId, setBomMaterialId] = useState('');
  const [bomQty, setBomQty] = useState('1');

  // Status update
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('');

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [projRes, siteRes, matRes, invRes] = await Promise.all([
        supabase.from('panel_projects').select('*, sites(name)').order('created_at', { ascending: false }),
        supabase.from('sites').select('*').eq('is_active', true).order('name'),
        supabase.from('materials').select('*, categories(name)').eq('is_active', true).order('name'),
        supabase.from('inventory').select('*'),
      ]);
      setProjects(projRes.data || []);
      setSites(siteRes.data || []);
      setMaterials(matRes.data || []);
      setInventory(invRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const fetchBOM = async (projectId: string) => {
    const { data } = await supabase.from('panel_bom').select('*, materials(name, unit, categories(name))').eq('panel_project_id', projectId);
    setBomItems(data || []);
  };

  const openAddDialog = () => {
    setName(''); setPanelType('PLC Panel'); setSiteId(''); setDescription(''); setAssignedTo('');
    setDialogOpen(true);
  };

  const openDetail = async (project: any) => {
    setSelectedProject(project);
    await fetchBOM(project.id);
    setDetailOpen(true);
  };

  const handleCreate = async () => {
    if (!name.trim()) { toast.error('Panel name is required'); return; }
    if (!siteId) { toast.error('Site is required'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('panel_projects').insert({
        name: name.trim(),
        panel_type: panelType,
        site_id: siteId,
        description: description.trim() || null,
        assigned_to: assignedTo.trim() || null,
        created_by: user?.id || null,
      });
      if (error) throw error;
      toast.success('Panel project created');
      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBOM = async () => {
    if (!bomMaterialId) { toast.error('Material is required'); return; }
    if (!bomQty || parseInt(bomQty) <= 0) { toast.error('Valid quantity required'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('panel_bom').insert({
        panel_project_id: selectedProject.id,
        material_id: bomMaterialId,
        quantity_required: parseInt(bomQty),
      });
      if (error) throw error;
      toast.success('Material added to BOM');
      setBomDialogOpen(false);
      setBomMaterialId(''); setBomQty('1');
      await fetchBOM(selectedProject.id);
    } catch (error: any) {
      toast.error(error.message || 'Failed to add');
    } finally {
      setSaving(false);
    }
  };

  const handleConsumeMaterial = async (bomItem: any) => {
    setConsuming(true);
    try {
      // Check inventory
      const matInventory = inventory.filter(i => i.material_id === bomItem.material_id);
      const totalStock = matInventory.reduce((s: number, i: any) => s + (i.quantity || 0), 0);
      const qtyToConsume = bomItem.quantity_required - bomItem.quantity_consumed;

      if (qtyToConsume <= 0) { toast.info('Already fully consumed'); return; }
      if (totalStock < qtyToConsume) { toast.error(`Insufficient stock! Need ${qtyToConsume}, have ${totalStock}`); return; }

      // Deduct from inventory (first available location)
      let remaining = qtyToConsume;
      for (const inv of matInventory) {
        if (remaining <= 0) break;
        const deduct = Math.min(inv.quantity || 0, remaining);
        if (deduct > 0) {
          await supabase.from('inventory').update({ quantity: (inv.quantity || 0) - deduct }).eq('id', inv.id);
          remaining -= deduct;
        }
      }

      // Update BOM item
      await supabase.from('panel_bom').update({
        quantity_consumed: bomItem.quantity_required,
        is_consumed: true,
        consumed_at: new Date().toISOString(),
      }).eq('id', bomItem.id);

      // Log in history
      const material = materials.find(m => m.id === bomItem.material_id);
      await supabase.from('material_history').insert({
        action_type: 'outward',
        material_id: bomItem.material_id,
        material_name: material?.name,
        quantity: qtyToConsume,
        performed_by: user?.email || 'System',
        remarks: `Consumed for panel: ${selectedProject.name}`,
        site_id: selectedProject.site_id,
        site_name: selectedProject.sites?.name,
        created_by: user?.id || null,
      });

      toast.success('Material consumed for panel assembly');
      await fetchBOM(selectedProject.id);
      // Refresh inventory
      const { data: invData } = await supabase.from('inventory').select('*');
      setInventory(invData || []);
    } catch (error: any) {
      toast.error(error.message || 'Failed to consume');
    } finally {
      setConsuming(false);
    }
  };

  const handleStatusChange = async () => {
    if (!newStatus || !selectedProject) return;
    setSaving(true);
    try {
      const updateData: any = { status: newStatus };
      if (newStatus === 'assembly') updateData.started_at = new Date().toISOString();
      if (newStatus === 'ready') updateData.completed_at = new Date().toISOString();
      if (newStatus === 'dispatched') updateData.dispatched_at = new Date().toISOString();

      const { error } = await supabase.from('panel_projects').update(updateData).eq('id', selectedProject.id);
      if (error) throw error;

      // Log dispatch in history
      if (newStatus === 'dispatched') {
        await supabase.from('material_history').insert({
          action_type: 'outward',
          material_name: selectedProject.name,
          quantity: 1,
          performed_by: user?.email || 'System',
          remarks: `Panel dispatched to site: ${selectedProject.sites?.name}`,
          site_id: selectedProject.site_id,
          site_name: selectedProject.sites?.name,
          created_by: user?.id || null,
        });
      }

      toast.success(`Status updated to ${STATUS_CONFIG[newStatus]?.label}`);
      setStatusDialogOpen(false);
      setSelectedProject({ ...selectedProject, status: newStatus, ...updateData });
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const getAvailableStock = (materialId: string) => {
    return inventory.filter(i => i.material_id === materialId).reduce((s, i) => s + (i.quantity || 0), 0);
  };

  const columns = [
    {
      key: 'name', header: 'Panel Name',
      render: (item: any) => (
        <div>
          <span className="font-semibold">{item.name}</span>
          <p className="text-xs text-muted-foreground">{item.panel_type}</p>
        </div>
      )
    },
    {
      key: 'site', header: 'Site',
      render: (item: any) => <Badge variant="outline">{item.sites?.name || '-'}</Badge>
    },
    {
      key: 'status', header: 'Status',
      render: (item: any) => {
        const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.planning;
        return <Badge variant="outline" className={cfg.color}>{cfg.label}</Badge>;
      }
    },
    {
      key: 'assigned_to', header: 'Assigned To',
      render: (item: any) => <span className="text-sm">{item.assigned_to || '-'}</span>
    },
    {
      key: 'created_at', header: 'Created',
      render: (item: any) => new Date(item.created_at).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
    },
    {
      key: 'actions', header: 'Actions',
      render: (item: any) => (
        <Button variant="outline" size="sm" onClick={() => openDetail(item)}>
          <Eye className="h-4 w-4 mr-1" /> View
        </Button>
      )
    }
  ];

  const bomConsumedPercent = useMemo(() => {
    if (!bomItems.length) return 0;
    const consumed = bomItems.filter(b => b.is_consumed).length;
    return Math.round((consumed / bomItems.length) * 100);
  }, [bomItems]);

  const nextStatuses = (current: string) => {
    const flow: Record<string, string[]> = {
      planning: ['assembly'],
      assembly: ['testing'],
      testing: ['ready'],
      ready: ['dispatched'],
    };
    return flow[current] || [];
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Panel Assembly"
        description="Create panels from inventory materials, track stages, and dispatch to sites"
        action={<Button onClick={openAddDialog}><Plus className="h-4 w-4 mr-2" />New Panel Project</Button>}
      />

      <DataTable
        data={projects}
        columns={columns}
        searchPlaceholder="Search panels..."
        searchKeys={['name', 'panel_type', 'assigned_to']}
        isLoading={loading}
        emptyMessage="No panel projects yet"
      />

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Panel Project</DialogTitle>
            <DialogDescription>Create a new panel assembly project with materials from inventory</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Panel Name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. PLC Panel - Site ABC" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Panel Type</Label>
                <Select value={panelType} onValueChange={setPanelType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PLC Panel">PLC Panel</SelectItem>
                    <SelectItem value="Control Panel">Control Panel</SelectItem>
                    <SelectItem value="MCC Panel">MCC Panel</SelectItem>
                    <SelectItem value="VFD Panel">VFD Panel</SelectItem>
                    <SelectItem value="Distribution Panel">Distribution Panel</SelectItem>
                    <SelectItem value="Custom Panel">Custom Panel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Site *</Label>
                <Select value={siteId} onValueChange={setSiteId}>
                  <SelectTrigger><SelectValue placeholder="Select site" /></SelectTrigger>
                  <SelectContent>
                    {sites.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Assigned To</Label>
              <Input value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} placeholder="Technician name" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Panel details..." rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedProject && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  {selectedProject.name}
                  <Badge variant="outline" className={STATUS_CONFIG[selectedProject.status]?.color}>
                    {STATUS_CONFIG[selectedProject.status]?.label}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  {selectedProject.panel_type} • Site: {selectedProject.sites?.name || '-'}
                  {selectedProject.assigned_to && ` • Assigned: ${selectedProject.assigned_to}`}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                {/* Progress */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-muted rounded-full h-3 overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${bomConsumedPercent}%` }} />
                  </div>
                  <span className="text-sm font-bold">{bomConsumedPercent}%</span>
                </div>

                {/* Status Change */}
                {nextStatuses(selectedProject.status).length > 0 && (
                  <div className="flex gap-2">
                    {nextStatuses(selectedProject.status).map(s => (
                      <Button key={s} variant="outline" size="sm" onClick={() => { setNewStatus(s); setStatusDialogOpen(true); }}>
                        Move to {STATUS_CONFIG[s]?.label}
                      </Button>
                    ))}
                  </div>
                )}

                {/* BOM Table */}
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">Bill of Materials ({bomItems.length})</h3>
                  {selectedProject.status !== 'dispatched' && (
                    <Button size="sm" variant="outline" onClick={() => setBomDialogOpen(true)}>
                      <Plus className="h-3 w-3 mr-1" />Add Material
                    </Button>
                  )}
                </div>

                {bomItems.length === 0 ? (
                  <p className="text-center text-muted-foreground py-6">No materials added yet. Add materials to this panel's BOM.</p>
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
                            <Button
                              size="sm"
                              variant={stock >= needed ? 'default' : 'outline'}
                              disabled={consuming || stock < needed}
                              onClick={() => handleConsumeMaterial(bom)}
                            >
                              {consuming ? <Loader2 className="h-3 w-3 animate-spin" /> : `Consume (${needed})`}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {selectedProject.description && (
                  <div className="pt-2">
                    <p className="text-xs text-muted-foreground">{selectedProject.description}</p>
                  </div>
                )}
              </div>
            </>
          )}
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
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} (Stock: {getAvailableStock(m.id)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantity Required *</Label>
              <Input type="number" min="1" value={bomQty} onChange={(e) => setBomQty(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBomDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAddBOM} disabled={saving}>
              {saving && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Status Change Confirmation */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Change Status</DialogTitle>
            <DialogDescription>
              Move panel to <strong>{STATUS_CONFIG[newStatus]?.label}</strong>?
              {newStatus === 'dispatched' && ' This will mark the panel as dispatched to the site.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleStatusChange} disabled={saving}>
              {saving && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PanelAssembly;
