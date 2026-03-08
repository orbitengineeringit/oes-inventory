import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface CreatePanelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sites: any[];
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

const CreatePanelDialog = ({ open, onOpenChange, sites, userId, onCreated }: CreatePanelDialogProps) => {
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

  const resetForm = () => {
    setName(''); setPanelType('PLC Panel'); setSiteId(''); setDescription('');
    setPriority('normal'); setPurpose(''); setClientName(''); setProjectReference('');
    setEstimatedDate(''); setTotalCost(''); setNotes('');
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
        priority,
        purpose: purpose || null,
        client_name: clientName.trim() || null,
        project_reference: projectReference.trim() || null,
        estimated_completion_date: estimatedDate || null,
        total_cost: totalCost ? parseFloat(totalCost) : null,
        notes: notes.trim() || null,
        created_by: userId || null,
      });
      if (error) throw error;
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
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Panel Project</DialogTitle>
          <DialogDescription>Create a new panel assembly project with details</DialogDescription>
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
                  {PANEL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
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
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Purpose</Label>
              <Select value={purpose} onValueChange={setPurpose}>
                <SelectTrigger><SelectValue placeholder="Select purpose" /></SelectTrigger>
                <SelectContent>
                  {PURPOSES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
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
