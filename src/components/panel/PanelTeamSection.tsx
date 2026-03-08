import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Loader2, UserPlus, Trash2, Users } from 'lucide-react';

const TEAM_ROLES = ['Assembler', 'Wiring', 'Testing', 'Supervisor', 'Helper'];

interface PanelTeamSectionProps {
  projectId: string;
  teamMembers: any[];
  employees: any[];
  isDispatched: boolean;
  onRefresh: () => void;
}

const PanelTeamSection = ({ projectId, teamMembers, employees, isDispatched, onRefresh }: PanelTeamSectionProps) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [role, setRole] = useState('Assembler');
  const [saving, setSaving] = useState(false);

  const assignedIds = teamMembers.map(t => t.employee_id);
  const availableEmployees = employees.filter(e => !assignedIds.includes(e.id));

  const handleAdd = async () => {
    if (!employeeId) { toast.error('Select an employee'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('panel_team_members').insert({
        panel_project_id: projectId,
        employee_id: employeeId,
        role,
      });
      if (error) throw error;
      toast.success('Team member added');
      setDialogOpen(false);
      setEmployeeId(''); setRole('Assembler');
      onRefresh();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (memberId: string) => {
    const { error } = await supabase.from('panel_team_members').delete().eq('id', memberId);
    if (error) { toast.error('Failed to remove'); return; }
    toast.success('Member removed');
    onRefresh();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Users className="h-4 w-4" /> Team Members ({teamMembers.length})
        </h3>
        {!isDispatched && (
          <Button size="sm" variant="outline" onClick={() => setDialogOpen(true)}>
            <UserPlus className="h-3 w-3 mr-1" />Add Member
          </Button>
        )}
      </div>

      {teamMembers.length === 0 ? (
        <p className="text-center text-muted-foreground py-4 text-sm">No team members assigned yet.</p>
      ) : (
        <div className="space-y-2">
          {teamMembers.map(member => (
            <div key={member.id} className="flex items-center justify-between p-3 rounded-xl border bg-background">
              <div>
                <p className="font-medium text-sm">{member.employees?.name || 'Unknown'}</p>
                <p className="text-xs text-muted-foreground">{member.employees?.mobile || ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{member.role}</Badge>
                {!isDispatched && (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleRemove(member.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Add Team Member</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Employee *</Label>
              <Select value={employeeId} onValueChange={setEmployeeId}>
                <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {availableEmployees.map(e => (
                    <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TEAM_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PanelTeamSection;
