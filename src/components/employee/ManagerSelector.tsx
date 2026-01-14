import { useState, useEffect } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, UserCheck } from 'lucide-react';

interface Manager {
  id: string;
  name: string;
  designation_name: string | null;
}

interface Props {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

export const ManagerSelector = ({ selectedIds, onChange, disabled }: Props) => {
  const [managers, setManagers] = useState<Manager[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchManagers();
  }, []);

  const fetchManagers = async () => {
    try {
      // Fetch employees with Manager designation
      const { data: designations } = await supabase
        .from('designations')
        .select('id')
        .in('name', ['Manager', 'Owner', 'Project Manager', 'Operations Manager', 'Sales Manager'])
        .eq('is_active', true);

      const designationIds = designations?.map(d => d.id) || [];

      if (designationIds.length === 0) {
        // If no manager designations exist, show all employees as potential approvers
        const { data } = await supabase
          .from('employees')
          .select('id, name, designations(name)')
          .eq('is_active', true)
          .order('name');
        
        setManagers((data || []).map(e => ({
          id: e.id,
          name: e.name,
          designation_name: (e.designations as any)?.name || null
        })));
      } else {
        const { data } = await supabase
          .from('employees')
          .select('id, name, designations(name)')
          .eq('is_active', true)
          .in('designation_id', designationIds)
          .order('name');
        
        setManagers((data || []).map(e => ({
          id: e.id,
          name: e.name,
          designation_name: (e.designations as any)?.name || null
        })));
      }
    } catch (error) {
      console.error('Error fetching managers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (managerId: string) => {
    if (disabled) return;
    
    if (selectedIds.includes(managerId)) {
      onChange(selectedIds.filter(id => id !== managerId));
    } else {
      onChange([...selectedIds, managerId]);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-sm text-muted-foreground">Loading managers...</span>
      </div>
    );
  }

  if (managers.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-2">
        No managers found. Add employees with Manager designation first.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <Label className="flex items-center gap-2">
        <UserCheck className="h-4 w-4" />
        Select Manager(s) for Approval
      </Label>
      <div className="grid gap-2 sm:grid-cols-2">
        {managers.map((manager) => (
          <div
            key={manager.id}
            className={`flex items-center space-x-3 rounded-lg border p-3 cursor-pointer transition-colors ${
              selectedIds.includes(manager.id) 
                ? 'border-primary bg-primary/5' 
                : 'hover:bg-muted/50'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            onClick={() => handleToggle(manager.id)}
          >
            <Checkbox
              checked={selectedIds.includes(manager.id)}
              onCheckedChange={() => handleToggle(manager.id)}
              disabled={disabled}
            />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{manager.name}</p>
              {manager.designation_name && (
                <Badge variant="secondary" className="text-xs mt-1">
                  {manager.designation_name}
                </Badge>
              )}
            </div>
          </div>
        ))}
      </div>
      {selectedIds.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {selectedIds.length} manager(s) selected
        </p>
      )}
    </div>
  );
};
