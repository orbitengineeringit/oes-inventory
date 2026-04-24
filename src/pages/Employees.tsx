import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useUserRoles } from '@/hooks/useUserRoles';
import { toast } from 'sonner';
import { Plus, Edit, Loader2, KeyRound } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type Employee = Database['public']['Tables']['employees']['Row'];
type Designation = Database['public']['Tables']['designations']['Row'];
type EmployeeStatus = Database['public']['Enums']['employee_status'];

const Employees = () => {
  const { isOwner } = useUserRoles();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [resetPinDialogOpen, setResetPinDialogOpen] = useState(false);
  const [resetPinEmployee, setResetPinEmployee] = useState<Employee | null>(null);
  const [resettingPin, setResettingPin] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<EmployeeStatus>('office');

  // Validation errors
  const [nameError, setNameError] = useState('');
  const [designationError, setDesignationError] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [emailError, setEmailError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [empRes, desRes, contactsRes] = await Promise.all([
        supabase.from('employees')
          .select('id, name, designation_id, status, is_active, created_at, updated_at, pin_set_at, designations(name)')
          .eq('is_active', true).order('name'),
        supabase.from('designations').select('*').eq('is_active', true).order('name'),
        // Owner/Admin only — RPC returns empty/error for others (caught silently)
        supabase.rpc('get_employee_contact', { _employee_id: null as any }),
      ]);

      const contactsMap = new Map<string, { mobile: string | null; email: string | null }>();
      (contactsRes?.data as any[] | null || []).forEach((c) => {
        contactsMap.set(c.id, { mobile: c.mobile, email: c.email });
      });
      
      // Enrich employees with searchable computed fields
      const enrichedEmployees = (empRes.data || []).map((e: any) => {
        const contact = contactsMap.get(e.id);
        return {
          ...e,
          mobile: contact?.mobile ?? null,
          email: contact?.email ?? null,
          designation_name: e.designations?.name || ''
        };
      });
      
      setEmployees(enrichedEmployees);
      setDesignations(desRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const clearErrors = () => {
    setNameError('');
    setDesignationError('');
    setMobileError('');
    setEmailError('');
  };

  const openAddDialog = () => {
    setEditingEmployee(null);
    setName('');
    setDesignationId('');
    setMobile('');
    setEmail('');
    setStatus('office');
    clearErrors();
    setDialogOpen(true);
  };

  const openEditDialog = (employee: Employee) => {
    setEditingEmployee(employee);
    setName(employee.name);
    setDesignationId(employee.designation_id || '');
    setMobile(employee.mobile || '');
    setEmail(employee.email || '');
    setStatus(employee.status || 'office');
    clearErrors();
    setDialogOpen(true);
  };

  // Validate mobile on blur
  const validateMobileOnBlur = () => {
    if (mobile.trim()) {
      const digitsOnly = mobile.replace(/\D/g, '');
      if (digitsOnly.length !== 10) {
        setMobileError('Mobile number must be exactly 10 digits');
      } else if (mobile !== digitsOnly) {
        setMobile(digitsOnly);
        setMobileError('');
      } else {
        setMobileError('');
      }
    } else {
      setMobileError('');
    }
  };

  // Validate email on blur
  const validateEmailOnBlur = () => {
    if (email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setEmailError('Please enter a valid email address');
      } else {
        setEmailError('');
      }
    } else {
      setEmailError('');
    }
  };

  // Validate name on blur
  const validateNameOnBlur = () => {
    if (!name.trim()) {
      setNameError('Name is required');
    } else {
      setNameError('');
    }
  };

  const handleSave = async () => {
    // Clear previous errors
    clearErrors();
    
    let hasErrors = false;

    // Validate name (required)
    if (!name.trim()) {
      setNameError('Name is required');
      hasErrors = true;
    }

    // Validate designation (required)
    if (!designationId) {
      setDesignationError('Designation is required');
      hasErrors = true;
    }

    // Validate mobile (required, 10 digits)
    if (!mobile.trim()) {
      setMobileError('Mobile number is required');
      hasErrors = true;
    } else {
      const digitsOnly = mobile.replace(/\D/g, '');
      if (digitsOnly.length !== 10) {
        setMobileError('Mobile number must be exactly 10 digits');
        hasErrors = true;
      }
    }

    // Validate email (required, valid format)
    if (!email.trim()) {
      setEmailError('Email is required');
      hasErrors = true;
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setEmailError('Please enter a valid email address');
        hasErrors = true;
      }
    }

    if (hasErrors) {
      toast.error('Please fill all required fields correctly');
      return;
    }

    setSaving(true);
    try {
      const mobileDigits = mobile.replace(/\D/g, '');
      
      if (editingEmployee) {
        const { error } = await supabase
          .from('employees')
          .update({
            name: name.trim(),
            designation_id: designationId || null,
            mobile: mobileDigits || null,
            email: email.trim() || null,
            status
          })
          .eq('id', editingEmployee.id);
        
        if (error) throw error;
        toast.success('Employee updated successfully');
      } else {
        const { error } = await supabase
          .from('employees')
          .insert({
            name: name.trim(),
            designation_id: designationId || null,
            mobile: mobileDigits || null,
            email: email.trim() || null,
            status
          });
        
        if (error) throw error;
        toast.success('Employee added successfully');
      }

      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save employee');
    } finally {
      setSaving(false);
    }
  };

  const getDesignationName = (id: string | null) => {
    if (!id) return '-';
    const des = designations.find(d => d.id === id);
    return des?.name || '-';
  };

  const getStatusBadge = (s: string | null) => {
    const variants: Record<string, string> = {
      office: 'bg-green-500/10 text-green-600 border-green-500/20',
      site: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
      office_site: 'bg-purple-500/10 text-purple-600 border-purple-500/20'
    };
    return variants[s || 'office'] || '';
  };

  const getStatusLabel = (s: string | null) => {
    const labels: Record<string, string> = {
      office: 'Office',
      site: 'Site',
      office_site: 'Office + Site'
    };
    return labels[s || 'office'] || s;
  };

  const columns = [
    { key: 'name', header: 'Name' },
    {
      key: 'designation_id',
      header: 'Designation',
      render: (item: Employee) => getDesignationName(item.designation_id)
    },
    { key: 'mobile', header: 'Mobile', render: (item: Employee) => item.mobile || '-' },
    { key: 'email', header: 'Email', render: (item: Employee) => item.email || '-' },
    {
      key: 'status',
      header: 'Status',
      render: (item: Employee) => (
        <Badge variant="outline" className={getStatusBadge(item.status)}>
          {getStatusLabel(item.status)}
        </Badge>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: Employee) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)}>
            <Edit className="h-4 w-4" />
          </Button>
          {isOwner() && item.pin_hash && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-orange-600 hover:text-orange-700"
              onClick={() => { setResetPinEmployee(item); setResetPinDialogOpen(true); }}
            >
              <KeyRound className="h-4 w-4" />
            </Button>
          )}
        </div>
      )
    }
  ];

  return (
    <>
      <PageHeader
        title="Employees"
        description="Manage your employees and their details"
        action={
          <Button onClick={openAddDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Add Employee
          </Button>
        }
      />

      <DataTable
        data={employees}
        columns={columns}
        searchPlaceholder="Search by name, email, mobile, designation, status..."
        searchKeys={['name', 'email', 'mobile', 'designation_name', 'status']}
        isLoading={loading}
        emptyMessage="No employees found. Add your first employee!"
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingEmployee ? 'Edit Employee' : 'Add Employee'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={validateNameOnBlur}
                placeholder="Employee name"
                className={nameError ? 'border-destructive' : ''}
              />
              {nameError && <p className="text-xs text-destructive">{nameError}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="designation">Designation *</Label>
              <Select 
                value={designationId} 
                onValueChange={(v) => {
                  setDesignationId(v);
                  setDesignationError('');
                }}
              >
                <SelectTrigger className={designationError ? 'border-destructive' : ''}>
                  <SelectValue placeholder="Select designation" />
                </SelectTrigger>
                <SelectContent>
                  {designations.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {designationError && <p className="text-xs text-destructive">{designationError}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="mobile">Mobile (10 digits) *</Label>
              <Input
                id="mobile"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  setMobileError('');
                }}
                onBlur={validateMobileOnBlur}
                placeholder="10-digit mobile number"
                maxLength={10}
                className={mobileError ? 'border-destructive' : ''}
              />
              {mobileError && <p className="text-xs text-destructive">{mobileError}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError('');
                }}
                onBlur={validateEmailOnBlur}
                placeholder="Email address"
                className={emailError ? 'border-destructive' : ''}
              />
              {emailError && <p className="text-xs text-destructive">{emailError}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as EmployeeStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="office">Office</SelectItem>
                  <SelectItem value="site">Site</SelectItem>
                  <SelectItem value="office_site">Office + Site</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingEmployee ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset PIN Dialog */}
      <Dialog open={resetPinDialogOpen} onOpenChange={setResetPinDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-orange-600" />
              Reset PIN
            </DialogTitle>
            <DialogDescription>
              This will clear the PIN for <strong>{resetPinEmployee?.name}</strong>. They will need to set a new PIN on their next action.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetPinDialogOpen(false)}>Cancel</Button>
            <Button 
              variant="destructive"
              disabled={resettingPin}
              onClick={async () => {
                if (!resetPinEmployee) return;
                setResettingPin(true);
                try {
                  const { data, error } = await supabase.rpc('reset_employee_pin', { _employee_id: resetPinEmployee.id });
                  if (error) throw error;
                  if (!data) throw new Error('Employee not found');
                  toast.success(`PIN reset for ${resetPinEmployee.name}. They can set a new PIN on next action.`);
                  setResetPinDialogOpen(false);
                  fetchData();
                } catch (err: any) {
                  toast.error(err.message || 'Failed to reset PIN');
                } finally {
                  setResettingPin(false);
                }
              }}
            >
              {resettingPin && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Reset PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Employees;