import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Truck } from 'lucide-react';

interface DispatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: any;
  employees: any[];
  userId?: string;
  userEmail?: string;
  onDispatched: () => void;
}

const DispatchDialog = ({ open, onOpenChange, project, employees, userId, userEmail, onDispatched }: DispatchDialogProps) => {
  const [saving, setSaving] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [remarks, setRemarks] = useState('');

  const handleDispatch = async () => {
    if (!employeeId) { toast.error('Select who is taking the panel'); return; }
    if (!vehicleNo.trim()) { toast.error('Vehicle number is required'); return; }
    setSaving(true);
    try {
      const employee = employees.find(e => e.id === employeeId);
      const { error } = await supabase.from('panel_projects').update({
        status: 'dispatched',
        dispatched_at: new Date().toISOString(),
        dispatched_by_employee_id: employeeId,
        dispatched_vehicle_no: vehicleNo.trim(),
        dispatch_remarks: remarks.trim() || null,
      }).eq('id', project.id);
      if (error) throw error;

      // Log in history
      await supabase.from('material_history').insert({
        action_type: 'outward',
        material_name: project.name,
        quantity: 1,
        performed_by: userEmail || 'System',
        remarks: `Panel dispatched to site: ${project.sites?.name}. Carried by: ${employee?.name || '-'}. Vehicle: ${vehicleNo}`,
        site_id: project.site_id,
        site_name: project.sites?.name,
        created_by: userId || null,
      });

      toast.success('Panel dispatched successfully');
      onOpenChange(false);
      setEmployeeId(''); setVehicleNo(''); setRemarks('');
      onDispatched();
    } catch (error: any) {
      toast.error(error.message || 'Failed to dispatch');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Truck className="h-5 w-5" /> Dispatch Panel</DialogTitle>
          <DialogDescription>
            Dispatch <strong>{project?.name}</strong> to site <strong>{project?.sites?.name}</strong>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Carried By (Employee) *</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger><SelectValue placeholder="Who is taking the panel?" /></SelectTrigger>
              <SelectContent>
                {employees.map(e => (
                  <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Vehicle Number *</Label>
            <Input value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} placeholder="e.g. MH-12-AB-1234" />
          </div>
          <div className="space-y-2">
            <Label>Dispatch Remarks</Label>
            <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Any notes about the dispatch..." rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleDispatch} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Dispatch
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DispatchDialog;
